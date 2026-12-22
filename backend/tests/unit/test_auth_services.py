import uuid
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import jwt
import pytest
from fastapi import HTTPException

from services.auth_services import (
    COOKIE_NAME,
    JWT_ALGORITHM,
    JWT_SECRET_KEY,
    create_access_token,
    get_current_user,
    get_current_user_optional,
    hash_password,
    verify_password,
)


def test_hash_et_verify_password_valide():
    """Vérifie le hachage Bcrypt (coût 12, sel unique) et la vérification positive."""
    
    password_1 = "Test1234!"
    hash_1 = hash_password(password_1,)
    hash_2 = hash_password(password_1)
    
    assert "$2b$12$" in hash_1
    assert hash_1 != password_1
    assert hash_1 != hash_2
    assert verify_password(password_1,  hash_1) is True


def test_verify_password_errone_echoue():
    """Vérifie qu'un mauvais mot de passe est rejeté."""
    
    password_1 = "Test1234!"
    password_2 = "Error1234!"
    hash_1 = hash_password(password_1)
    
    assert verify_password(password_2, hash_1) is False
    


def test_create_access_token_contient_sub_role_et_exp():
    """Vérifie le contenu du payload JWT signé."""
    
    user_id_1 = uuid.uuid4()
    token_1 = create_access_token(user_id_1, "apprenant")
        
    payload_1 = jwt.decode(token_1,key=JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])

    assert payload_1["sub"] == str(user_id_1)
    assert payload_1["role"] == "apprenant"
    assert payload_1["exp"] > datetime.now(timezone.utc).timestamp()



def test_get_current_user_rejette_sans_cookie():
    """Vérifie qu'une requête sans cookie lève une HTTPException 401."""
    
    request_1 =  SimpleNamespace(cookies={})
    
    with pytest.raises(HTTPException) as exc_info:
        get_current_user(request=request_1, db=None)
    
    assert exc_info.value.status_code == 401


def test_get_current_user_rejette_jeton_expire():
    """Vérifie qu'un JWT expiré lève une HTTPException 401."""
    
    user_id_1 = str(uuid.uuid4())
    expired_exp = datetime.now(timezone.utc) - timedelta(minutes=5)
    payload = {"sub": user_id_1, "role": "apprenant", "exp": expired_exp}
    expired_token = jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
         
    request = SimpleNamespace(cookies={COOKIE_NAME: expired_token})
        
    with pytest.raises(HTTPException) as exc_info:
        
        get_current_user(request, None)
    assert exc_info.value.status_code == 401
    


def test_get_current_user_rejette_jeton_falsifie():
    """Vérifie qu'un JWT signé avec une autre clé secrète est rejeté (401)."""
    
    payload = {"sub": str(uuid.uuid4()),
               "role": "apprenant",
               "exp": datetime.now(timezone.utc)+ timedelta(minutes=10)
               }
    
    falsified_token = jwt.encode(payload, "Mauvaise_clé", algorithm=JWT_ALGORITHM)
    
    request = SimpleNamespace(cookies={COOKIE_NAME: falsified_token})    
        
    with pytest.raises(HTTPException) as exc_info:
        
        get_current_user(request, None)
    assert exc_info.value.status_code == 401



def test_get_current_user_optional_renvoie_none_pour_visiteur():
    """Vérifie que get_current_user_optional renvoie None (sans crasher) si aucun cookie n'est présent."""
    
    assert get_current_user_optional(SimpleNamespace(cookies={}),None) is None