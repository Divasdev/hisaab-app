from fastapi import FastAPI,HTTPException,status,Depends
from models import UserOut,UserSignUp,ExpenseIn,ExpenseOut
from typing import Annotated
app = FastAPI(title="Hisaab Karo API",version="0.1.0")

@app.get("/")
def test_route():
   return {"ok": True}
   
@app.get("/health")
def api_health():
   return {"status":"ok"}

expenses_db:dict[int,dict]={}

@app.post("/expenses",response_model=ExpenseOut,status_code=status.HTTP_201_CREATED)
def create_expenses(expense:ExpenseIn):
   new_id=len(expenses_db)+1
   saved={"id":new_id,**expense.model_dump()}
   expenses_db[expense.id]=saved
   
   return saved
   

      

   

