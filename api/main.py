from typing import Optional, List, Dict
from fastapi import FastAPI, HTTPException, status, Query
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, HttpUrl
import random

# -------------------------------------------------------------------
# Configuración principal de la app
# -------------------------------------------------------------------

app = FastAPI(
    title="Navidad API",
    version="1.0.0",
    description="API pública para webapp de regalos de Navidad",
)

API_PREFIX = "/api/v1"

# -------------------------------------------------------------------
# CORS - abierto para desarrollo
# -------------------------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],      # en desarrollo, acceso desde cualquier origen
    allow_credentials=False,  # debe ser False si allow_origins=["*"]
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------------------------------------------------
# Modelos Pydantic (requests / responses)
# -------------------------------------------------------------------

class HeartbeatResponse(BaseModel):
    alive: bool = True


class UserCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    budget: Optional[int] = Field(
        0,
        ge=0,
        description="Presupuesto del usuario en CLP (por defecto 0)",
    )


class UserOut(BaseModel):
    id: int
    name: str
    budget: int = 0


class UserBudgetPatch(BaseModel):
    """
    Body para PATCH /users/{uid}/budget

    Se valida manualmente que budget >= 0 para poder devolver
    el error con estructura:
      {
        "success": false,
        "error": "INVALID_BUDGET",
        "details": "Budget must be >= 0."
      }
    en vez de un 422 de validación automática.
    """
    budget: int


class GiftCreate(BaseModel):
    uid: int = Field(..., description="ID del usuario que pide el regalo")
    name: str = Field(..., min_length=1, max_length=200)
    location: Optional[str] = Field(None, max_length=300)
    link: Optional[HttpUrl] = None
    image_webp_base64: Optional[str] = Field(
        None,
        description="Imagen en formato 'data:image/webp;base64,AAAA...'"
    )
    description: Optional[str] = None
    price: Optional[int] = Field(None, ge=0)


class GiftUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    location: Optional[str] = Field(None, max_length=300)
    link: Optional[HttpUrl] = None
    image_webp_base64: Optional[str] = None
    description: Optional[str] = None
    price: Optional[int] = Field(None, ge=0)


class GiftOut(BaseModel):
    id: int
    uid: int
    name: str
    location: Optional[str]
    link: Optional[HttpUrl]
    description: Optional[str]
    price: Optional[int]
    taken_by_uid: Optional[int] = Field(
        None,
        description="UID de quien va a regalar este gift, si aplica",
    )


class GiftImageResponse(BaseModel):
    id: int
    image_webp_base64: str


class ExternalGiftCreate(BaseModel):
    uid: int = Field(..., description="ID del usuario que hará el regalo")
    recipient: str = Field(..., min_length=1, max_length=200)
    name: str = Field(..., min_length=1, max_length=200)
    location: Optional[str] = Field(None, max_length=300)
    link: Optional[HttpUrl] = None
    image_webp_base64: Optional[str] = Field(
        None,
        description="Imagen en formato 'data:image/webp;base64,AAAA...'"
    )
    description: Optional[str] = None
    price: Optional[int] = Field(None, ge=0)


class ExternalGiftUpdate(BaseModel):
    recipient: Optional[str] = Field(None, min_length=1, max_length=200)
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    location: Optional[str] = Field(None, max_length=300)
    link: Optional[HttpUrl] = None
    image_webp_base64: Optional[str] = None
    description: Optional[str] = None
    price: Optional[int] = Field(None, ge=0)


class ExternalGiftOut(BaseModel):
    id: int
    uid: int
    recipient: str
    name: str
    location: Optional[str]
    link: Optional[HttpUrl]
    image_webp_base64: Optional[str]
    description: Optional[str]
    price: Optional[int]


# -------------------------------------------------------------------
# "Base de datos" en memoria (para desarrollo)
# -------------------------------------------------------------------

# users: clave = uid (entero aleatorio entre 1532 y 159622)
users: Dict[int, UserOut] = {}


# gifts: clave = gift_id incremental
class GiftInternal(BaseModel):
    id: int
    uid: int
    name: str
    location: Optional[str] = None
    link: Optional[HttpUrl] = None
    image_webp_base64: Optional[str] = None
    description: Optional[str] = None
    price: Optional[int] = None
    taken_by_uid: Optional[int] = None


gifts: Dict[int, GiftInternal] = {}
_next_gift_id: int = 1


# external gifts: clave = external_gift_id incremental
class ExternalGiftInternal(BaseModel):
    id: int
    uid: int
    recipient: str
    name: str
    location: Optional[str] = None
    link: Optional[HttpUrl] = None
    image_webp_base64: Optional[str] = None
    description: Optional[str] = None
    price: Optional[int] = None


external_gifts: Dict[int, ExternalGiftInternal] = {}
_next_external_gift_id: int = 1

# Rango de IDs públicos de usuarios
USER_UID_MIN = 1532
USER_UID_MAX = 159_622


# -------------------------------------------------------------------
# Helpers
# -------------------------------------------------------------------

def generate_unique_user_id() -> int:
    """Genera un UID entre USER_UID_MIN y USER_UID_MAX, sin colisión."""
    max_attempts = 10000
    for _ in range(max_attempts):
        candidate = random.randint(USER_UID_MIN, USER_UID_MAX)
        if candidate not in users:
            return candidate
    raise RuntimeError("No se pudo generar un UID único para usuario.")


def error_response(
        status_code: int,
        error: str,
        details: Optional[str] = None,
) -> JSONResponse:
    payload = {"success": False, "error": error}
    if details:
        payload["details"] = details
    return JSONResponse(status_code=status_code, content=payload)


def get_user_or_404(uid: int) -> UserOut:
    user = users.get(uid)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )
    return user


def get_gift_or_404(gift_id: int) -> GiftInternal:
    gift = gifts.get(gift_id)
    if not gift:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Gift not found",
        )
    return gift


def get_external_gift_or_404(external_gift_id: int) -> ExternalGiftInternal:
    gift = external_gifts.get(external_gift_id)
    if not gift:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="External gift not found",
        )
    return gift


# -------------------------------------------------------------------
# Endpoints
# -------------------------------------------------------------------

# Heartbeat ----------------------------------------------------------


@app.get(f"{API_PREFIX}/heartbeat", response_model=HeartbeatResponse)
def heartbeat():
    """
    Verifica que la API está viva.
    Respuesta: {"alive": true}
    """
    return HeartbeatResponse(alive=True)


# Users --------------------------------------------------------------


@app.get(f"{API_PREFIX}/users", response_model=List[UserOut])
def list_users():
    """
    Lista todos los usuarios registrados.
    """
    return list(users.values())


@app.post(f"{API_PREFIX}/users/new")
def create_user(payload: UserCreate):
    """
    Crea un nuevo usuario.

    Request:
    {
      "name": "Luis Godoy",
      "budget": 50000   # opcional
    }

    Responses:
    - 201: {"success": true, "id": UID, "name": "...", "budget": 0}
    - 400: {"success": false, "error": "MISSING_INFORMATION", ...}
    - 409: {"success": false, "error": "USER_ALREADY_EXISTS", ...}
    """
    name = payload.name.strip()
    if not name:
        return error_response(
            status.HTTP_400_BAD_REQUEST,
            "MISSING_INFORMATION",
            "Field 'name' must not be empty.",
        )

    # Verificar si ya existe un usuario con ese nombre
    for u in users.values():
        if u.name == name:
            return error_response(
                status.HTTP_409_CONFLICT,
                "USER_ALREADY_EXISTS",
                "A user with that name already exists.",
            )

    uid = generate_unique_user_id()
    budget = payload.budget if payload.budget is not None else 0

    user = UserOut(id=uid, name=name, budget=budget)
    users[uid] = user

    return JSONResponse(
        status_code=status.HTTP_201_CREATED,
        content={"success": True, "id": uid, "name": name, "budget": budget},
    )


@app.patch(f"{API_PREFIX}/users/{{uid}}/budget")
def patch_user_budget(uid: int, payload: UserBudgetPatch):
    """
    Actualiza el presupuesto de un usuario.

    Request:
      PATCH /api/v1/users/{uid}/budget
      {
        "budget": 60000
      }

    Respuestas esperadas según contrato:

    - 200 OK
      {
        "success": true,
        "id": integer,
        "name": string,
        "budget": integer
      }

    - 400 INVALID_BUDGET (budget < 0)
      {
        "success": false,
        "error": "INVALID_BUDGET",
        "details": "Budget must be >= 0."
      }

    - 404 USER_NOT_FOUND
      {
        "success": false,
        "error": "USER_NOT_FOUND",
        "details": "User with given uid does not exist."
      }
    """
    # Validar presupuesto manualmente para controlar el formato de error
    if payload.budget < 0:
        return error_response(
            status.HTTP_400_BAD_REQUEST,
            "INVALID_BUDGET",
            "Budget must be >= 0.",
        )

    user = users.get(uid)
    if user is None:
        return error_response(
            status.HTTP_404_NOT_FOUND,
            "USER_NOT_FOUND",
            "User with given uid does not exist.",
        )

    # Actualizar en la "BD" en memoria
    updated_user = UserOut(id=user.id, name=user.name, budget=payload.budget)
    users[uid] = updated_user

    return {
        "success": True,
        "id": updated_user.id,
        "name": updated_user.name,
        "budget": updated_user.budget,
    }


# Gifts (regalos pedidos por usuarios) -------------------------------


@app.post(f"{API_PREFIX}/gifts/new")
def create_gift(payload: GiftCreate):
    """
    Crea un nuevo gift (regalo solicitado por un usuario).

    Campos obligatorios: uid, name
    """
    # Validar usuario
    try:
        get_user_or_404(payload.uid)
    except HTTPException:
        return error_response(
            status.HTTP_404_NOT_FOUND,
            "INVALID_UID",
            "User with given uid does not exist.",
        )

    name = payload.name.strip()
    if not name:
        return error_response(
            status.HTTP_400_BAD_REQUEST,
            "MISSING_INFORMATION",
            "Field 'name' must not be empty.",
        )

    global _next_gift_id
    gift_id = _next_gift_id
    _next_gift_id += 1

    gift_internal = GiftInternal(
        id=gift_id,
        uid=payload.uid,
        name=name,
        location=payload.location,
        link=payload.link,
        image_webp_base64=payload.image_webp_base64,
        description=payload.description,
        price=payload.price,
        taken_by_uid=None,
    )
    gifts[gift_id] = gift_internal

    return JSONResponse(
        status_code=status.HTTP_201_CREATED,
        content={
            "success": True,
            "id": gift_id,
            "name": name,
        },
    )


@app.get(f"{API_PREFIX}/gifts", response_model=List[GiftOut])
def list_gifts():
    """
    Lista todos los gifts (sin incluir la imagen).
    """
    result: List[GiftOut] = []
    for gift in gifts.values():
        result.append(
            GiftOut(
                id=gift.id,
                uid=gift.uid,
                name=gift.name,
                location=gift.location,
                link=gift.link,
                description=gift.description,
                price=gift.price,
                taken_by_uid=gift.taken_by_uid,
            )
        )
    return result


@app.get(f"{API_PREFIX}/gifts/{{gift_id}}/image", response_model=GiftImageResponse)
def get_gift_image(gift_id: int):
    """
    Devuelve la imagen (webp en base64) de un gift específico.
    """
    gift = get_gift_or_404(gift_id)
    if not gift.image_webp_base64:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Image not found for this gift",
        )
    return GiftImageResponse(id=gift.id, image_webp_base64=gift.image_webp_base64)


@app.patch(f"{API_PREFIX}/gifts/{{gift_id}}", response_model=GiftOut)
def update_gift(gift_id: int, payload: GiftUpdate):
    """
    Edita parámetros de un gift.
    No permite cambiar uid ni taken_by_uid.
    """
    gift = get_gift_or_404(gift_id)

    update_data = payload.dict(exclude_unset=True)
    if "name" in update_data:
        new_name = update_data["name"].strip()
        if not new_name:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Field 'name' must not be empty.",
            )
        gift.name = new_name
    if "location" in update_data:
        gift.location = update_data["location"]
    if "link" in update_data:
        gift.link = update_data["link"]
    if "image_webp_base64" in update_data:
        gift.image_webp_base64 = update_data["image_webp_base64"]
    if "description" in update_data:
        gift.description = update_data["description"]
    if "price" in update_data:
        gift.price = update_data["price"]

    gifts[gift_id] = gift

    return GiftOut(
        id=gift.id,
        uid=gift.uid,
        name=gift.name,
        location=gift.location,
        link=gift.link,
        description=gift.description,
        price=gift.price,
        taken_by_uid=gift.taken_by_uid,
    )


@app.delete(f"{API_PREFIX}/gifts/{{gift_id}}")
def delete_gift(gift_id: int):
    """
    Borra un gift, sólo si nadie lo ha tomado.
    """
    gift = get_gift_or_404(gift_id)

    if gift.taken_by_uid is not None:
        return error_response(
            status.HTTP_409_CONFLICT,
            "GIFT_ALREADY_TAKEN",
            "Gift cannot be deleted because it is already taken.",
        )

    del gifts[gift_id]
    return {"success": True}


# Asignar / liberar quién regala un gift -----------------------------


@app.get(f"{API_PREFIX}/gift/gift")
def take_gift(
        gift_id: int = Query(..., description="ID del regalo"),
        giver_uid: int = Query(..., description="UID de quien va a regalar"),
):
    """
    Asigna que 'giver_uid' va a regalar el gift 'gift_id'.
    """
    gift = get_gift_or_404(gift_id)

    # Validar usuario que regala
    try:
        get_user_or_404(giver_uid)
    except HTTPException:
        return error_response(
            status.HTTP_404_NOT_FOUND,
            "INVALID_GIVER_UID",
            "User (giver_uid) does not exist.",
        )

    if gift.taken_by_uid is not None:
        return error_response(
            status.HTTP_409_CONFLICT,
            "GIFT_ALREADY_TAKEN",
            "Gift is already taken by another user.",
        )

    # Evitar que alguien se regale a sí mismo
    if giver_uid == gift.uid:
        return error_response(
            status.HTTP_400_BAD_REQUEST,
            "INVALID_OPERATION",
            "User cannot take their own gift.",
        )

    gift.taken_by_uid = giver_uid
    gifts[gift_id] = gift

    return {
        "success": True,
        "gift_id": gift_id,
        "giver_uid": giver_uid,
    }


@app.delete(f"{API_PREFIX}/gift/gift/{{gift_id}}")
def release_gift(gift_id: int):
    """
    Libera un gift: deja de estar tomado (no lo borra).
    """
    gift = get_gift_or_404(gift_id)

    if gift.taken_by_uid is None:
        return error_response(
            status.HTTP_409_CONFLICT,
            "GIFT_NOT_TAKEN",
            "Gift is not currently taken.",
        )

    gift.taken_by_uid = None
    gifts[gift_id] = gift

    return {"success": True}


# External gifts -----------------------------------------------------


@app.post(f"{API_PREFIX}/external/new")
def create_external_gift(payload: ExternalGiftCreate):
    """
    Crea un regalo externo (no asociado a un usuario receptor interno).
    Campos obligatorios: uid, recipient, name
    """
    # Validar usuario que hará el regalo
    try:
        get_user_or_404(payload.uid)
    except HTTPException:
        return error_response(
            status.HTTP_404_NOT_FOUND,
            "INVALID_UID",
            "User with given uid does not exist.",
        )

    recipient = payload.recipient.strip()
    if not recipient:
        return error_response(
            status.HTTP_400_BAD_REQUEST,
            "MISSING_INFORMATION",
            "Field 'recipient' must not be empty.",
        )

    name = payload.name.strip()
    if not name:
        return error_response(
            status.HTTP_400_BAD_REQUEST,
            "MISSING_INFORMATION",
            "Field 'name' must not be empty.",
        )

    global _next_external_gift_id
    eg_id = _next_external_gift_id
    _next_external_gift_id += 1

    gift_internal = ExternalGiftInternal(
        id=eg_id,
        uid=payload.uid,
        recipient=recipient,
        name=name,
        location=payload.location,
        link=payload.link,
        image_webp_base64=payload.image_webp_base64,
        description=payload.description,
        price=payload.price,
    )
    external_gifts[eg_id] = gift_internal

    return JSONResponse(
        status_code=status.HTTP_201_CREATED,
        content={
            "success": True,
            "external_gift_id": eg_id,
            "name": name,
        },
    )


@app.get(f"{API_PREFIX}/external", response_model=List[ExternalGiftOut])
def list_external_gifts():
    """
    Lista todos los regalos externos.
    (Incluye la imagen en base64 si está almacenada.)
    """
    result: List[ExternalGiftOut] = []
    for gift in external_gifts.values():
        result.append(
            ExternalGiftOut(
                id=gift.id,
                uid=gift.uid,
                recipient=gift.recipient,
                name=gift.name,
                location=gift.location,
                link=gift.link,
                image_webp_base64=gift.image_webp_base64,
                description=gift.description,
                price=gift.price,
            )
        )
    return result


@app.delete(f"{API_PREFIX}/external/{{external_gift_id}}")
def delete_external_gift(external_gift_id: int):
    """
    Borra un regalo externo.
    """
    _ = get_external_gift_or_404(external_gift_id)
    del external_gifts[external_gift_id]
    return {"success": True}


@app.patch(
    f"{API_PREFIX}/external/{{external_gift_id}}",
    response_model=ExternalGiftOut,
)
def update_external_gift(
        external_gift_id: int,
        payload: ExternalGiftUpdate,
):
    """
    Edita parámetros de un regalo externo.
    """
    gift = get_external_gift_or_404(external_gift_id)

    data = payload.dict(exclude_unset=True)

    if "recipient" in data:
        new_recipient = data["recipient"].strip()
        if not new_recipient:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Field 'recipient' must not be empty.",
            )
        gift.recipient = new_recipient

    if "name" in data:
        new_name = data["name"].strip()
        if not new_name:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Field 'name' must not be empty.",
            )
        gift.name = new_name

    if "location" in data:
        gift.location = data["location"]
    if "link" in data:
        gift.link = data["link"]
    if "image_webp_base64" in data:
        gift.image_webp_base64 = data["image_webp_base64"]
    if "description" in data:
        gift.description = data["description"]
    if "price" in data:
        gift.price = data["price"]

    external_gifts[external_gift_id] = gift

    return ExternalGiftOut(
        id=gift.id,
        uid=gift.uid,
        recipient=gift.recipient,
        name=gift.name,
        location=gift.location,
        link=gift.link,
        image_webp_base64=gift.image_webp_base64,
        description=gift.description,
        price=gift.price,
    )


# -------------------------------------------------------------------
# Nota: para ejecutar localmente:
# uvicorn main:app --reload --host 0.0.0.0 --port 8000
# y acceder a /docs o /redoc para ver la documentación.
# -------------------------------------------------------------------
