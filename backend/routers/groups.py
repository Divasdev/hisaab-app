from fastapi import APIRouter, HTTPException, status
from sqlmodel import select
from database import SessionDep
from auth import CurrentUser
from models import Group, Member, Activity,GroupCreate,GroupOut,MemberCreate,MemberOut,User,MemberUpdate,GroupUpdate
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





@router.patch(
    "/{group_id}/members/{member_id}",
    response_model=MemberOut,
    status_code=status.HTTP_200_OK
)
def update_member(
    member_id: int,
    member_in: MemberUpdate,
    access: GroupMember,
    session: SessionDep,
    current_user: CurrentUser,
):
    # 1. Get the group and caller's membership
    group, caller = access

    active = (
        Member.group_id == group.id,
        Member.removed_at.is_(None)
    )

    # 2. Find the member being edited
    target = session.exec(
        select(Member).where(
            *active,
            Member.id == member_id
        )
    ).first()

    if target is None:
        raise HTTPException(
            status_code=404,
            detail="That person is not in this group."
        )

    # 3. Extract only the supplied fields
    changes = member_in.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(
            status_code=422,
            detail="Provide a name, email or role."
        )

    # =========================================
    # CASE 1 — CHANGE MEMBER ROLE
    # =========================================

    if "role" in changes:

        # Reject mixed operations
        if len(changes) != 1:
            raise HTTPException(
                status_code=422,
                detail="Change the role separately."
            )

        # Only admins can change roles
        if caller.role != "admin":
            raise HTTPException(
                status_code=403,
                detail="Only group admins can do this."
            )

        role = changes["role"]

        if role is None:
            raise HTTPException(
                status_code=422,
                detail="Unknown role."
            )

        # Guests cannot become admins
        if target.user_id is None:
            raise HTTPException(
                status_code=409,
                detail="Only people who have joined Hisaab Karo can be admins."
            )

        # Prevent demotion of the last admin
        if target.role == "admin" and role == "member":

            other_admin = select(Member.id).where(
                *active,
                Member.role == "admin",
                Member.user_id.is_not(None),
                Member.id != target.id
            ).limit(1)

            if session.exec(other_admin).first() is None:
                raise HTTPException(
                    status_code=409,
                    detail="A group needs at least one admin."
                )

        # Update and log only if the role changed
        if role != target.role:

            target.role = role

            session.add(
                Activity(
                    group_id=group.id,
                    actor_id=current_user.id,
                    type="role_changed",
                    data={
                        "member_id": target.id,
                        "role": role
                    }
                )
            )

    # =========================================
    # CASE 2 — EDIT GUEST NAME OR EMAIL
    # =========================================

    else:

        # Joined members manage their own profiles
        if target.user_id is not None:
            raise HTTPException(
                status_code=409,
                detail="They have joined, so they choose their own name."
            )

        # Update email
        if "email" in changes:

            email = changes["email"]

            if email is not None:

                email = email.strip().lower()

                # Check duplicate emails, excluding the target
                duplicate = (
                    select(Member.id)
                    .outerjoin(User, Member.user_id == User.id)
                    .where(
                        *active,
                        Member.id != target.id,
                        or_(
                            func.lower(Member.invite_email) == email,
                            func.lower(User.email) == email
                        )
                    )
                    .limit(1)
                )

                if session.exec(duplicate).first() is not None:
                    raise HTTPException(
                        status_code=409,
                        detail="Someone with this email is already in the group."
                    )

            target.invite_email = email

        # Update name
        if "name" in changes:

            name = (changes["name"] or "").strip()

            if not name:
                raise HTTPException(
                    status_code=422,
                    detail="Type their name."
                )

            if name != target.name:

                session.add(
                    Activity(
                        group_id=group.id,
                        actor_id=current_user.id,
                        type="member_renamed",
                        data={
                            "member_id": target.id,
                            "from": target.name,
                            "to": name
                        }
                    )
                )

                target.name = name

    # =========================================
    # RETURN UPDATED MEMBER
    # =========================================

    result = MemberOut(
        id=target.id,
        name=target.name,
        joined=target.user_id is not None,
        invite_email=target.invite_email
    )

    session.commit()

    return result
   
  
  
@router.patch(
    "/{group_id}",
    response_model=GroupOut,
    status_code=status.HTTP_200_OK
)
def update_group(
    group_in: GroupUpdate,
    access: GroupAdmin,
    session: SessionDep,
):
    # 1. Get the authorized group and admin
    group, admin = access

    # 2. Extract supplied fields
    changes = group_in.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(
            status_code=422,
            detail="Provide a name or kind."
        )

    # 3. Validate the group kind
    kind = changes.get("kind", group.kind)

    if kind is None:
        raise HTTPException(
            status_code=422,
            detail="Pick what kind of group this is."
        )

    # 4. Update the group name
    if "name" in changes:

        name = (changes["name"] or "").strip()

        if not name:
            raise HTTPException(
                status_code=422,
                detail="Give the group a name."
            )

        if len(name) > 40:
            raise HTTPException(
                status_code=422,
                detail="Keep the name under 40 characters."
            )

        # 5. Log activity only when the name changes
        if name != group.name:

            session.add(
                Activity(
                    group_id=group.id,
                    actor_id=admin.user_id,
                    type="group_renamed",
                    data={
                        "from": group.name,
                        "to": name
                    }
                )
            )

            group.name = name

    # 6. Update kind
    group.kind = kind

    # 7. Save everything
    session.commit()
    session.refresh(group)

    return group
   
   
      
      
         
      
   
   
   
   
   
   
   




