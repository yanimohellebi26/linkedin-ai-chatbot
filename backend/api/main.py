from fastapi import FastAPI

app = FastAPI()

@app.get("/")
async def root():
    return {"message": "Bienvenue sur le chatbot LinkedIn IA !"}
