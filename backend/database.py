from typing import Annotated
from fastapi import Depends
from sqlmodel import Session,create_engine,SQLModel
from pathlib import Path
APP_DIR = Path(__file__).resolve().parent
database_url: str = f"sqlite:///{APP_DIR / 'database.db'}"

if database_url.startswith("sqlite"):
   connect_args={"check_same_thread" : False}
else:
   connect_args={"check_same_thread" : None}
   
   
engine=create_engine(
   database_url,
   connect_args=connect_args,
   pool_pre_ping = True, 
)


def get_session():
   with Session(engine)  as session:
      yield session
      
      
      

SessionDep=Annotated[Session,Depends(get_session)]


def create_db():
   SQLModel.metadata.create_all(engine)
   
   