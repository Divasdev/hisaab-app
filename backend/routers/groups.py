from fastapi import APIRouter, HTTPException, status
from sqlmodel import select
from database import SessionDep
from auth import CurrentUser
from models import Group, Member, Activity,GroupCreate,GroupOut,MemberCreate,MemberOut,User
from datetime import datetime, timezone
from permissions.permissions import GroupMember, GroupAdmin
from sqlalchemy import func,or_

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
   
   
   
   session.add(group)
   session.flush()
   
   member=Member(
      group_id=group.id,
      user_id=current_user.id,
      name=current_user.name,
      role="admin",
      added_by=current_user.id,
      joined_at= datetime.now(timezone.utc)   
   )
   
   session.add(member)
   
   #the typed people
   created_members=[]
   seen_emails=set()
   for people in group_in.members:
      
      name=people.name.strip()
      
      if not name:
         raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Type their name."
         )
         
      email=people.email.strip().lower() if people.email else None
      
       # 3. Skip the current user
      if email==current_user.email.lower():
         continue 
      
      if email:
         if email in seen_emails:
            raise HTTPException(
               status_code=status.HTTP_409_CONFLICT,
               detail="Someone with this email is already in the group."
            )
            
         seen_emails.add(email)
         
      member=Member(
         group_id=group.id,
         name=name,
         invite_email=email,
         added_by=current_user.id
      )
      
      
      session.add(member)
      
      created_members.append(member)
      
      
   if len(created_members) + 1>50:
      raise HTTPException(
         status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
         detail="A group can have at most 50 people."
      )
   session.flush()
   
   activity=Activity(
      group_id=group.id,
      actor_id=current_user.id,
      type="group_created",
      data={"name":group.name}
   )
   session.add(activity)
   
   for member in created_members:
      activity=Activity(
         group_id=group.id,
         type="member_added",
         actor_id=current_user.id,
         data={
            "member_id": member.id,
            "name":member.name
         }
      )
      
      session.add(activity)
      
   session.commit()
   session.refresh(group)
   return group
   
   
#This is the route to add guest/add person button in frontend 

@router.post(
      "/{group_id}/members",
      response_model=MemberOut,
      status_code=status.HTTP_201_CREATED
   )

def add_guest(
   member_in:MemberCreate,
   session:SessionDep,
   current_user:CurrentUser,
   group_member:GroupMember
):
   group,_=group_member
   
   name=member_in.name.strip()
   
   if not name:
      raise HTTPException(
         status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
         detail="Type their name. "
      )
   
   email=member_in.email.strip().lower() if member_in.email else None
   
   active=(
      Member.group_id == group.id,
      Member.removed_at.is_(None)
   )
   if email:
      
      if email==current_user.email.lower():
         raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="That is your own email. You are already in the group. "
         )
    # Check registered members and guests
       
      duplicate=(
         select(Member.id)
         .outerjoin(User,Member.user_id == User.id)
         .where(
            *active,
            or_(
               func.lower(Member.invite_email) == email,
               func.lower(User.email) == email,
            )
         )
         .limit(1)
   )
   
      if session.exec(duplicate).first() is not None:
         raise HTTPException(
            status_code= status.HTTP_409_CONFLICT,
            detail="Someone with this email is already in the group. "
      )
   # 5. Check group capacity
   count= select(func.count()).select_from(Member).where(*active)
   
   if session.exec(count).one() >= 50:
      raise HTTPException(
         status_code= status.HTTP_422_UNPROCESSABLE_CONTENT,
         detail="A group can have at most 50 people. "
         
      )
      
   member = Member(
      group_id=group.id,
      name=name,
      invite_email=email,
      added_by=current_user.id
   )
   
   
   session.add(member)
   session.flush()
   
   
   member_activity=Activity(
         group_id=group.id,
         type="member_added",
         actor_id=current_user.id,
         data={
            "member_id": member.id,
            "name":member.name
         }
      )
      
   session.add(member_activity)
   
   
   result=MemberOut(
      id=member.id,
      name=member.name,
      joined=member.user_id is not None,
      invite_email=member.invite_email
   )
   
   session.commit()
   
   return result





   
   
   
   
   
      
      
         
      
   
   
   
   
   
   
   




