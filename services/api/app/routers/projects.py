from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..db import get_db
from ..models import User, Project, Scene
from ..schemas import ProjectCreate, ProjectPatch, ProjectOut, SceneCreate, SceneOut
from ..security import get_current_user

router = APIRouter(tags=["projects"])


def owned_project(db: Session, user_id: str, project_id: str) -> Project:
    project = db.query(Project).filter(Project.id == project_id, Project.user_id == user_id).first()
    if not project:
        raise HTTPException(404, "Projeto não encontrado.")
    return project


@router.get("/projects", response_model=list[ProjectOut])
def list_projects(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return db.query(Project).filter(Project.user_id == user.id).order_by(Project.updated_at.desc()).all()


@router.post("/projects", response_model=ProjectOut, status_code=201)
def create_project(payload: ProjectCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    project = Project(user_id=user.id, name=payload.name.strip(), description=payload.description, format=payload.format)
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get("/projects/{project_id}", response_model=ProjectOut)
def get_project(project_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return owned_project(db, user.id, project_id)


@router.patch("/projects/{project_id}", response_model=ProjectOut)
def patch_project(project_id: str, payload: ProjectPatch, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    project = owned_project(db, user.id, project_id)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(project, key, value)
    db.commit()
    db.refresh(project)
    return project


@router.delete("/projects/{project_id}", status_code=204)
def delete_project(project_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    project = owned_project(db, user.id, project_id)
    db.delete(project)
    db.commit()
    return None


@router.get("/projects/{project_id}/scenes", response_model=list[SceneOut])
def list_scenes(project_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    owned_project(db, user.id, project_id)
    return db.query(Scene).filter(Scene.project_id == project_id, Scene.user_id == user.id).order_by(Scene.sort_order).all()


@router.post("/projects/{project_id}/scenes", response_model=SceneOut, status_code=201)
def create_scene(project_id: str, payload: SceneCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    owned_project(db, user.id, project_id)
    scene = Scene(project_id=project_id, user_id=user.id, **payload.model_dump())
    db.add(scene)
    db.commit()
    db.refresh(scene)
    return scene