from fastapi import APIRouter, HTTPException, status
from sqlmodel import select
from database import SessionDep
from auth import CurrentUser
from models import Group, Member, Activity,GroupCreate,GroupOut,MemberCreate
from datetime import datetime, timezone


router=APIRouter(
   prefix="/api/groups",
   tags=["Groups"]
)




@router.post("",
             response_model=GroupOut,
             status_code=status.HTTP_201_CREATED,
             )
def create_group(group_in:GroupCreate, session : SessionDep ,current_user: CurrentUser):
   name=group_in.name.strip()
   
   if not name:
      raise HTTPException(
         status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
         detail="Give the group a name."
      )
      
   group=Group(
      name=name,
      kind=group_in.kind,
      created_by = current_user.id
   )
   
   member=Member(
      group_id=group.id,
      user_id=current_user.id,
      
      
   )
   
   session.add(group)
   session.flush()
   
   print(group.id)
   
   
   
   
   
   
   




