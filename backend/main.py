from fastapi import FastAPI,HTTPException,status,Depends
from models import UserOut,UserSignUp
from typing import Annotated
app = FastAPI(title="Hisaab Karo API",version="0.1.0")

@app.get("/")
def test_route():
   return {"ok": True}
   
@app.get("/health")
def api_health():
   return {"status":"ok"}



      

   

