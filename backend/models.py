from pydantic import BaseModel,Field,EmailStr

class UserSignUp(BaseModel):
   username: str=Field(min_length=3,max_length=30)
   email:EmailStr
   password:str=Field(min_length=8,max_length=72)
   
class UserOut(BaseModel):
   username: str=Field(min_length=3,max_length=30)
   email:EmailStr
   
   
class ExpenseIn(BaseModel):
   title: str = Field(min_length=1,max_length=50)
   amount_paise:int=Field(gt=0)
   note:str | None=Field(default=None,max_length=200)
   
class ExpenseOut(ExpenseIn):
   id:int
   
   

   
   
   