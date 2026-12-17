from fastapi import FastAPI,HTTPException,status,Depends,APIRouter
from models import UserOut,UserSignUp
from typing import Annotated
from contextlib import asynccontextmanager
from database import create_db
from auth import router as auth_router, users_router
from routers.groups import router as  groups_router 

@asynccontextmanager
async def lifespan(app:FastAPI):
   create_db()
   yield
   
   
app = FastAPI(title="Hisaab Karo API",version="0.1.0",lifespan=lifespan)
   
app.include_router(auth_router)
app.include_router(users_router)
app.include_router(groups_router)
