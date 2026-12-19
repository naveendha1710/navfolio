# backend/main.py
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from datetime import datetime
from openpyxl import load_workbook, Workbook
from email.message import EmailMessage
from pydantic import BaseModel, Field, ValidationError, field_validator
import os
import re
import smtplib
import time

app = FastAPI(title="Portfolio Lead Collector & Resume Sender")

# Configure CORS for the React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["POST", "GET", "OPTIONS"],
    allow_headers=["Content-Type"],
)

OUTLOOK_EMAIL = os.getenv("OUTLOOK_EMAIL", "your_email@example.com")
OUTLOOK_APP_PASSWORD = os.getenv("OUTLOOK_APP_PASSWORD", "")
OWNER_NAME = os.getenv("PORTFOLIO_OWNER_NAME", "Portfolio Owner")

EXCEL_FILE = os.getenv("LEADS_EXCEL_FILE", os.path.join(os.path.dirname(__file__), "leads.xlsx"))
RESUME_PATH = os.getenv("RESUME_PDF_PATH", os.path.join(os.path.dirname(__file__), "Resume.pdf"))

MAX_EMAIL_LENGTH = 254
STRICT_EMAIL_REGEX = re.compile(
    r"^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$"
)
DISALLOWED_EMAIL_CHARS = re.compile(r"[\s,;<>\\\"\'\r\n]")
FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")

IP_COOLDOWN_SECONDS = 60
EMAIL_COOLDOWN_SECONDS = 600
_ip_cooldowns: dict[str, float] = {}
_email_cooldowns: dict[str, float] = {}


def validate_single_email(value: str) -> str:
    if not isinstance(value, str):
        raise ValueError("Invalid email address.")
    trimmed = value.strip()
    if not trimmed or len(trimmed) > MAX_EMAIL_LENGTH:
        raise ValueError("Please enter a valid email address.")
    if DISALLOWED_EMAIL_CHARS.search(trimmed):
        raise ValueError("Please enter a valid single email address.")
    local_part = trimmed.split("@", 1)[0]
    if not local_part or len(local_part) > 64 or ".." in local_part:
        raise ValueError("Please enter a valid email address.")
    if not STRICT_EMAIL_REGEX.match(trimmed):
        raise ValueError("Please enter a valid email address.")
    return trimmed


def sanitize_excel_cell(value: str) -> str:
    if not value:
        return ""
    if value[0] in FORMULA_PREFIXES:
        return f"'{value}"
    return value


def _prune_expired(store: dict[str, float], now: float) -> None:
    expired = [k for k, expires_at in store.items() if expires_at <= now]
    for k in expired:
        del store[k]


def is_rate_limited(client_ip: str, normalized_email: str) -> bool:
    now = time.monotonic()
    _prune_expired(_ip_cooldowns, now)
    _prune_expired(_email_cooldowns, now)
    return (
        _ip_cooldowns.get(client_ip, 0) > now
        or _email_cooldowns.get(normalized_email, 0) > now
    )


def record_rate_limit(client_ip: str, normalized_email: str) -> None:
    now = time.monotonic()
    _ip_cooldowns[client_ip] = now + IP_COOLDOWN_SECONDS
    _email_cooldowns[normalized_email] = now + EMAIL_COOLDOWN_SECONDS


class ContactPayload(BaseModel):
    email: str
    gotcha: str = Field(default="", alias="_gotcha")

    model_config = {"populate_by_name": True}

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        return validate_single_email(v)


def append_to_excel(user_email: str):
    if not os.path.exists(EXCEL_FILE):
        wb = Workbook()
        ws = wb.active
        ws.title = "Leads"
        ws.append(["Timestamp", "Name", "Email", "Message"])
        wb.save(EXCEL_FILE)

    wb = load_workbook(EXCEL_FILE)
    ws = wb.active
    ws.append([
        datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "",
        sanitize_excel_cell(user_email),
        "",
    ])
    wb.save(EXCEL_FILE)


def send_resume_email(recipient_email: str):
    """Sends hardcoded resume email using Outlook SMTP."""
    if not OUTLOOK_APP_PASSWORD or OUTLOOK_EMAIL == "your_email@example.com":
        print("[Info] OUTLOOK_APP_PASSWORD not set. Skipping SMTP delivery.")
        return

    msg = EmailMessage()
    msg['Subject'] = f"Thanks for connecting! | {OWNER_NAME}'s Portfolio & Resume"
    msg['From'] = f"{OWNER_NAME} <{OUTLOOK_EMAIL}>"
    msg['To'] = recipient_email

    greeting = "Hi there,"
    body = f"""{greeting}

Thanks for checking out my portfolio! As requested, I have attached my resume to this email. 

Let me know if you have any questions or would like to schedule a quick chat regarding any opportunities.

Best regards,
{OWNER_NAME}"""
    msg.set_content(body)

    if os.path.exists(RESUME_PATH):
        with open(RESUME_PATH, "rb") as f:
            msg.add_attachment(
                f.read(),
                maintype='application',
                subtype='pdf',
                filename=os.path.basename(RESUME_PATH)
            )

    with smtplib.SMTP("smtp-mail.outlook.com", 587) as server:
        server.starttls()
        server.login(OUTLOOK_EMAIL, OUTLOOK_APP_PASSWORD)
        server.send_message(msg)


@app.get("/")
def read_root():
    return {"status": "online", "message": "Portfolio Lead API is running."}


@app.post("/api/contact")
async def handle_contact(request: Request):
    try:
        content_type = request.headers.get("content-type", "")
        if "application/json" in content_type:
            raw_data = await request.json()
            if not isinstance(raw_data, dict):
                return JSONResponse(
                    status_code=400,
                    content={"status": "error", "message": "Invalid request payload."},
                )
        else:
            form = await request.form()
            raw_data = {
                "email": str(form.get("email", "")),
                "_gotcha": str(form.get("_gotcha", "")),
            }

        try:
            payload = ContactPayload.model_validate(raw_data)
        except ValidationError:
            return JSONResponse(
                status_code=400,
                content={"status": "error", "message": "Please enter a valid email address."},
            )

        if payload.gotcha.strip():
            return JSONResponse(
                status_code=400,
                content={"status": "error", "message": "Invalid submission."},
            )

        client_ip = request.client.host if request.client else "unknown"
        normalized_email = payload.email.lower()
        if is_rate_limited(client_ip, normalized_email):
            return JSONResponse(
                status_code=429,
                content={"status": "error", "message": "Too many requests. Please wait before trying again."},
            )

        record_rate_limit(client_ip, normalized_email)
        append_to_excel(payload.email)

        try:
            send_resume_email(payload.email)
            email_sent = True
        except Exception as mail_err:
            print(f"[Warning] Excel logged, but email sending failed: {mail_err}")
            email_sent = False

        return {
            "status": "success",
            "message": "Thank you! Your message has been sent successfully." if email_sent else "Email logged successfully.",
            "email_sent": email_sent,
        }
    except Exception as e:
        return JSONResponse(status_code=500, content={"status": "error", "message": str(e)})
