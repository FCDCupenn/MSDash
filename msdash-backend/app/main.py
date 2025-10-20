from fastapi import FastAPI
from .routers import registry, fit, isigs, quant
from .routers.isigs import quant_router
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="MS Dash Backend", version="0.1")

# 👇 Add this block
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5173",
        "http://localhost:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],    # includes OPTIONS for preflight
    allow_headers=["*"],    # allow JSON, custom headers, etc.
)




app.include_router(registry.router)
app.include_router(fit.router)
app.include_router(isigs.router)
app.include_router(quant_router)
app.include_router(quant.router)
