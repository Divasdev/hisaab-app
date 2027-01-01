from pydantic import BaseModel,EmailStr
from sqlmodel import SQLModel,Field
from datetime import datetime,timezone,date
from sqlalchemy import CheckConstraint,Index,text, Column, JSON
from typing import Literal

#this is shared field
class UserBase(SQLModel):
   name: str=Field(min_length=1,max_length=40,index=True)
   email:EmailStr=Field(unique=True,index=True)
   upi_id:str | None=None
   
 # this is what the User table stores or in simple words user schema  
class User(UserBase,table=True):
   id:int | None=Field(default=None,primary_key=True)
   hashed_password:str
   
# this is what user sends to POST /signup route 
class UserSignUp(UserBase):
   password:str=Field(min_length=8,max_length=72)
   
# this is what user sends to POST /login route 
class UserLogin(SQLModel):
   email:EmailStr
   password:str 
   
class UserOut(UserBase):
   id:int
   
class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
    
#this is request model/schema to update profile set or clear my UPI ID 
class UserUpdate(SQLModel):
   name:str | None=None
   upi_id:str | None=None
   
   
#This is group Model

class Group(SQLModel,table=True):
   __tablename__="groups"   
   id: int | None = Field(default=None, primary_key=True)
   name : str = Field(min_length=1,max_length=40)
   kind : str 
   created_by:int = Field(foreign_key="user.id",index=True)
   created_at:datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

   invite_version:int = Field(default=1)#  bumped on "reset link"; tokens with an older version stop working.
   invite_expires_at : datetime | None = None
   
   __table_args__ = (
    CheckConstraint("kind IN ('hostel', 'flat', 'trip', 'other')"),
)
   
#Member is called an association model.
class Member(SQLModel,table=True):
   __tablename__ = "members"
   id : int | None = Field(default=None,primary_key=True)
   group_id : int = Field(foreign_key="groups.id",index= True)
   user_id : int | None = Field(foreign_key="user.id",default = None , index= True)
   
   name : str = Field(min_length=1,max_length=40)
   role : str = Field(default="member" )
   
   invite_email : str | None=Field(default=None,max_length=254)
   added_by : int = Field( foreign_key="user.id",index= True)
   added_at : datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
   joined_at : datetime | None=None
   removed_at : datetime | None=None 
   

   __table_args__=(
   CheckConstraint(
      "role IN ('admin','member')",
      name="check_valid_role"
   ),
   Index(
      "unique_user_group_id",
      "group_id",
      "user_id",
      unique = True,
      sqlite_where=text("user_id IS NOT NULL")
   )
)
   
   
class Activity(SQLModel,table=True):
   __tablename__="activity"
   
   id : int | None = Field(default=None,primary_key=True)
   group_id : int = Field(foreign_key="groups.id")
   actor_id : int = Field(foreign_key="user.id",index=True)
   type: str = Field(max_length=30)
   
   data : dict = Field(
      default_factory=dict,
      sa_column=Column(JSON, nullable=False)
   )
   
   created_at:datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
   
   __table_args__=(
      Index(
         "ix_activity_group_created",
         "group_id",
         text("created_at DESC")
      ),
   )
   
   
   
   # this are the  request schemas 
   
class MemberCreate(SQLModel):
   name:str =Field(min_length=1,max_length=40)
   email : EmailStr | None=None
      
class MemberOut(SQLModel):
   id: int 
   name : str 
   joined : bool
   invite_email : EmailStr | None = None 
   
   
class GroupCreate(SQLModel):
   name:str =Field(min_length=1,max_length=40)
   kind : Literal['hostel', 'flat', 'trip', 'other']
   members : list[MemberCreate] = Field(default_factory = list)
   
   
   #this is response schema 
   
class GroupOut(SQLModel):
   id : int 
   name : str 
   kind : str 
   
   # this is schema for updating member details 
   
class MemberUpdate(SQLModel):
    name: str | None = Field(
        default=None,
        min_length=1,
        max_length=40
    )
    email: EmailStr | None = None
    role: Literal["admin", "member"] | None = None
   
class GroupUpdate(SQLModel):
    name: str | None = None
    kind: Literal["hostel", "flat", "trip", "other"] | None = None
    
   
   
   
   
 #This is expense database table ,it records who paid the bill
class Expense(SQLModel,table=True):
   __tablename__="expenses"
    
   id: int | None = Field(default=None, primary_key=True)
   group_id : int = Field(foreign_key="groups.id")
   description: str = Field(min_length=1, max_length=60)
   amount_paise: int = Field(gt=0, le=100000000)
   paid_by : int = Field(foreign_key="members.id", index=True )
   split_type: str = Field(max_length=10)
   category : str
   date : date 
   note: str = Field(default="", max_length=200)
   created_by : int =Field(foreign_key="user.id", index= True)
   created_at : datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
   updated_at : datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
   deleted_at : datetime | None = Field(default=None)

   __table_args__=(
      CheckConstraint(
      "amount_paise > 0 AND amount_paise <= 100000000 " ,
      name="check_expense_amount"
   ),
   
      CheckConstraint(
        "split_type IN ('equal', 'exact', 'shares')",
        name="check_split_type"
   ),
      CheckConstraint(
        "category IN ('food', 'groceries', 'rent', 'bills', "
        "'travel', 'stay', 'household', 'fun', 'other')",
        name="check_expense_category"
    ),
    
      Index(
        "ix_expense_group_date",
        "group_id",
        text("date DESC"),
        text("created_at DESC")
   ),
   
)
#This table records how much each person is responsible for. 
class ExpenseSplit(SQLModel,table=True):
   __tablename__ = "expense_splits"
   
   expense_id : int = Field(
      foreign_key="expenses.id",primary_key = True,
      ondelete= "CASCADE"
      
   )
   
   member_id : int = Field(
      foreign_key="members.id",
      primary_key = True,
      index = True
   )
   
   amount_paise : int = Field(
      ge=0
   )
   
   shares : int | None = None
   
   __table_args__ = (
    CheckConstraint(
        "amount_paise >= 0",
        name="check_split_amount"
    ),
)
   
   
