from fastapi import APIRouter, HTTPException, status
from sqlmodel import select
from database import SessionDep
from auth import CurrentUser
from models import Group, Member, Activity,GroupCreate,GroupOut,MemberCreate

router=APIRouter(
   prefix="/api/groups",
   tags=["Groups"]
)




@router.post("",
             response_model=GroupOut,
             status_code=status.HTTP_201_CREATED,
             )
def create_group(group_in:GroupCreate, session : SessionDep ,current_user: CurrentUser):
   return "Hello World!"


