from typing import Annotated
from fastapi import Depends
from sqlmodel import Session,create_engine,SQLModel
from pathlib import Path
from sqlalchemy import event
APP_DIR = Path(__file__).resolve().parent
database_url: str = f"sqlite:///{APP_DIR / 'database.db'}"

if database_url.startswith("sqlite"):
   connect_args={"check_same_thread" : False}
else:
   connect_args={}
   
   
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
   
# SQLite turns foreign keys off by default; Postgres has them on and has no PRAGMA.
if database_url.startswith("sqlite"):
   @event.listens_for(engine, "connect")
   def enable_foreign_keys(dbapi_connection, connection_record):
      cursor = dbapi_connection.cursor()
      cursor.execute("PRAGMA foreign_keys=ON")
      cursor.close()
    
    