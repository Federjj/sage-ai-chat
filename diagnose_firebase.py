"""
Script de diagnóstico detallado de Firebase
"""

import os
import json
from dotenv import load_dotenv

print("=" * 60)
print("  DIAGNÓSTICO DETALLADO DE FIREBASE")
print("=" * 60)
print()

# 1. Verificar archivo de credenciales
print("[1] Verificando archivo de credenciales...")
load_dotenv()
creds_path = os.getenv(
    "FIREBASE_CREDENTIALS_PATH", "firebase-adminsdk.json"
)

if os.path.exists(creds_path):
    print(f" Archivo encontrado: {creds_path}")

    # Leer y mostrar información del archivo
    with open(creds_path, "r") as f:
        creds_data = json.load(f)

    print(f"   Project ID: {creds_data.get('project_id')}")
    print(f"   Client Email: {creds_data.get('client_email')}")
    print(f"   Type: {creds_data.get('type')}")
else:
    print(f" Archivo NO encontrado: {creds_path}")
    exit(1)

print()

# 2. Intentar inicializar Firebase
print("[2] Inicializando Firebase Admin SDK...")
try:
    import firebase_admin
    from firebase_admin import credentials, firestore

    cred = credentials.Certificate(creds_path)
    app = firebase_admin.initialize_app(cred)

    print(f" Firebase inicializado")
    print(f"   App name: {app.name}")
    print(f"   Project ID: {app.project_id}")
except Exception as e:
    print(f" Error: {e}")
    exit(1)

print()

# 3. Verificar cliente de Firestore
print("[3] Creando cliente de Firestore...")
try:
    db = firestore.client()
    print(f" Cliente creado")
    print(f"   Tipo: {type(db)}")
except Exception as e:
    print(f" Error al crear cliente: {e}")
    print()
    print("POSIBLES CAUSAS:")
    print("1. La base de datos aún se está creando (espera 2-5 minutos)")
    print("2. Creaste 'Datastore mode' en lugar de 'Firestore Native mode'")
    print("3. La base de datos no se creó correctamente")
    print()
    print("SOLUCIÓN:")
    print("Ve a: https://console.firebase.google.com/project/sage-model/firestore")
    print("Verifica que veas 'Cloud Firestore' y no 'Datastore'")
    exit(1)

print()

# 4. Intentar operación de prueba
print("[4] Intentando operación de prueba...")
try:
    # Intentar listar colecciones
    collections = list(db.collections())
    print(f" Operación exitosa")
    print(f"   Colecciones existentes: {len(collections)}")
    if collections:
        for col in collections:
            print(f"   - {col.id}")
    else:
        print("   (No hay colecciones aún, esto es normal)")
except Exception as e:
    print(f" Error en operación: {e}")
    exit(1)

print()

# 5. Intentar escribir documento de prueba
print("[5] Intentando escribir documento de prueba...")
try:
    test_ref = db.collection("_test").document("connection_test")
    test_ref.set(
        {
            "message": "Prueba de conexión exitosa",
            "timestamp": firestore.SERVER_TIMESTAMP,
        }
    )
    print(" Escritura exitosa")

    # Leer el documento
    doc = test_ref.get()
    if doc.exists:
        print(" Lectura exitosa")
        print(f"   Datos: {doc.to_dict()}")

        # Eliminar documento de prueba
        test_ref.delete()
        print(" Documento de prueba eliminado")
    else:
        print("  No se pudo leer el documento")
except Exception as e:
    print(f" Error: {e}")
    exit(1)

print()
print("=" * 60)
print("   TODOS LOS TESTS PASARON")
print("=" * 60)
print()
print("Firebase está configurado correctamente!")
print("Puedes proceder a implementar los métodos en firebase_utils.py")
