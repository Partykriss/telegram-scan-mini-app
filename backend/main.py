import os
import asyncio
import logging
import uvicorn
import img2pdf
from datetime import datetime
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from aiogram import Bot, Dispatcher, types
from aiogram.types import BufferedInputFile
from dotenv import load_dotenv

# 1. Load environment variables
load_dotenv()
# Convert to int, default to 9011 for Dev
PORT = int(os.getenv("PORT", 9011))
BOT_TOKEN = os.getenv("BOT_TOKEN")
allowed_origins_raw = os.getenv("ALLOWED_ORIGINS", '')

# Fixed syntax: added () to strip
origins = [origin.strip() for origin in allowed_origins_raw.split(",") if origin]

# 2. Setup Logging
logging.basicConfig(level=logging.INFO)

# 3. Initialize FastAPI
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 4. Initialize Bot (Dispatcher not needed without polling/webhooks)
bot = Bot(token=BOT_TOKEN)

# 5. API route
@app.post("/upload")
async def handle_upload(
        user_id: str = Form(...),
        files: list[UploadFile] = File(...)
):
    try:
        logging.info(f"Processing PDF for user: {user_id}")

        image_data = []
        for file in files:
            content = await file.read()
            image_data.append(content)

        pdf_bytes = img2pdf.convert(image_data)
        date_stamp = datetime.now().strftime("%d-%m-%y")
        pdf_file = BufferedInputFile(pdf_bytes, filename=f"scan_{date_stamp}.pdf")

        # Just send - polling is not required for this
        await bot.send_document(
            chat_id=user_id,
            document=pdf_file,
            caption="✅ Your PDF is ready!"
        )

        return {"status": "ok", "message": "Sent to Telegram"}

    except Exception as e:
        logging.error(f"Error: {e}")
        return {"status": "error", "message": str(e)}

# 6. Simple Runner
if __name__ == "__main__":
    if not BOT_TOKEN:
        logging.error("BOT_TOKEN not found!")
    else:
        # We only run FastAPI. Bot is used as a client inside the route.
        uvicorn.run(app, host="0.0.0.0", port=PORT)
