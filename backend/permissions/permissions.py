from typing import Annotated

from database import SessionDep
from sqlmodel import select
from auth import CurrentUser
from fastapi import Depends, HTTPException, status
from models import Group, Member, Activity,GroupCreate,GroupOut,MemberCreate

def require_member(
   group_id:int,
   current_user:CurrentUser,
   session:SessionDep
):
   
   group = session.get(Group, group_id)
   
   if not  group:
      raise HTTPException(
         status_code=status.HTTP_404_NOT_FOUND,
         detail="This group does not exist."
      )
      
   statement=select(Member).where(
         Member.group_id==group_id,
         Member.user_id==current_user.id,
         Member.removed_at.is_(None)
   )
   
   membership=session.exec(statement).first()
   
   if not  membership:
      raise HTTPException(
         status_code=status.HTTP_403_FORBIDDEN,
         detail="You are not a member of this group."
      )
  
   return group,membership
      
GroupMember = Annotated[
   tuple[Group, Member],
   Depends(require_member)
]

      
def require_admin(
   access:GroupMember
)-> tuple[Group, Member]:
    group, membership = require_member(
        group_id, current_user, session
    )
    
    if  membership.role!="admin":
      
       raise HTTPException(
          status_code=status.HTTP_403_FORBIDDEN,
          detail="Only group admins can do this."
       )
   
    return group,membership
   
# Admin dependency
GroupAdmin = Annotated[
    tuple[Group, Member],
    Depends(require_admin)
]
      
      
      
   