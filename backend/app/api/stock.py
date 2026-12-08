# from fastapi import APIRouter, Depends, HTTPException, status
# from sqlalchemy.orm import Session
# from sqlalchemy import case, func
# from sqlalchemy.exc import IntegrityError

# from app.core.database import get_db
# from app.core.security import get_current_user
# from app.models.products import Product
# from app.models.stock_movements import StockMovement
# from app.models.users import User
# from app.schemas.stock_movements import (
#     StockMovementCreate,
#     StockMovementResponse
# )

# router = APIRouter(
#     prefix="/stock",
#     tags=["Stock"],
#     dependencies=[Depends(get_current_user)]
# )


# @router.get("/")
# def get_stock(db: Session = Depends(get_db)):
#     stock_quantity = func.coalesce(
#         func.sum(
#             case(
#                 (
#                     StockMovement.movement_type == "OUT",
#                     -StockMovement.quantity
#                 ),
#                 else_=StockMovement.quantity
#             )
#         ),
#         0
#     ).label("remaining_stock")

#     results = (
#         db.query(
#             Product.id.label("product_id"),
#             Product.product_name,
#             Product.unit_id,
#             stock_quantity
#         )
#         .outerjoin(
#             StockMovement,
#             Product.id == StockMovement.product_id
#         )
#         .filter(Product.is_active == True)
#         .group_by(
#             Product.id,
#             Product.product_name,
#             Product.unit_id
#         )
#         .order_by(Product.product_name)
#         .all()
#     )

#     return [
#         {
#             "product_id": row.product_id,
#             "product_name": row.product_name,
#             "unit_id": row.unit_id,
#             "remaining_stock": row.remaining_stock
#         }
#         for row in results
#     ]


# @router.post(
#     "/entry",
#     response_model=StockMovementResponse,
#     status_code=status.HTTP_201_CREATED
# )
# def create_stock_entry(
#     stock_data: StockMovementCreate,
#     db: Session = Depends(get_db),
#     current_user: User = Depends(get_current_user)
# ):
#     product = db.query(Product).filter(
#         Product.id == stock_data.product_id,
#         Product.is_active == True
#     ).first()

#     if not product:
#         raise HTTPException(
#             status_code=status.HTTP_404_NOT_FOUND,
#             detail="Active product not found"
#         )

#     new_movement = StockMovement(
#         product_id=product.id,
#         movement_type="IN",
#         quantity=stock_data.quantity,
#         created_by=current_user.id
#     )

#     try:
#         db.add(new_movement)
#         db.commit()
#         db.refresh(new_movement)

#         return new_movement

#     except IntegrityError:
#         db.rollback()
#         raise HTTPException(
#             status_code=status.HTTP_400_BAD_REQUEST,
#             detail="Stock entry could not be saved due to a database constraint"
#         )

#     except Exception:
#         db.rollback()
#         raise




# from fastapi import APIRouter, Depends, HTTPException, status
# from sqlalchemy.orm import Session
# from sqlalchemy import case, func
# from sqlalchemy.exc import IntegrityError

# from app.core.database import get_db
# from app.core.security import (
#     get_current_user,
#     require_page_permission
# )

# from app.models.products import Product
# from app.models.stock_movements import StockMovement
# from app.models.users import User

# from app.schemas.stock_movements import (
#     StockMovementCreate,
#     StockMovementResponse,
#     StockAdjustmentCreate
# )


# router = APIRouter(
#     prefix="/stock",
#     tags=["Stock"]
# )


# # =========================================================
# # GET STOCK
# # Returns stock separately for each product and unit.
# # Example:
# # Rice / Nos = 10
# # Rice / Kg  = 25
# # =========================================================

# @router.get(
#     "/",
#     dependencies=[Depends(require_page_permission("stock"))]
# )
# def get_stock(db: Session = Depends(get_db)):

#     stock_quantity = func.coalesce(
#         func.sum(
#             case(
#                 (
#                     StockMovement.movement_type == "OUT",
#                     -StockMovement.quantity
#                 ),
#                 else_=StockMovement.quantity
#             )
#         ),
#         0
#     ).label("remaining_stock")

#     unit_expr = func.coalesce(
#         StockMovement.unit_id,
#         Product.unit_id
#     ).label("unit_id")

#     results = (
#         db.query(
#             Product.id.label("product_id"),
#             Product.product_name,
#             unit_expr,
#             stock_quantity
#         )
#         .outerjoin(
#             StockMovement,
#             Product.id == StockMovement.product_id
#         )
#         .filter(Product.is_active == True)
#         .group_by(
#             Product.id,
#             Product.product_name,
#             Product.unit_id,
#             StockMovement.unit_id
#         )
#         .order_by(
#             Product.product_name,
#             Product.id,
#             StockMovement.unit_id
#         )
#         .all()
#     )

#     return [
#         {
#             "product_id": row.product_id,
#             "product_name": row.product_name,
#             "unit_id": row.unit_id,
#             "remaining_stock": row.remaining_stock
#         }
#         for row in results
#     ]


# # =========================================================
# # CREATE STOCK ENTRY
# # Adds incoming stock for a product and selected unit.
# # =========================================================

# @router.post(
#     "/entry",
#     response_model=StockMovementResponse,
#     status_code=status.HTTP_201_CREATED,
#     dependencies=[Depends(require_page_permission("products_in"))]
# )
# def create_stock_entry(
#     stock_data: StockMovementCreate,
#     db: Session = Depends(get_db),
#     current_user: User = Depends(get_current_user)
# ):

#     # Find active product
#     product = (
#         db.query(Product)
#         .filter(
#             Product.id == stock_data.product_id,
#             Product.is_active == True
#         )
#         .first()
#     )

#     if not product:
#         raise HTTPException(
#             status_code=status.HTTP_404_NOT_FOUND,
#             detail="Active product not found"
#         )

#     # Use default unit if unit_id was not provided
#     unit_id = (
#         stock_data.unit_id
#         if stock_data.unit_id is not None
#         else product.unit_id
#     )

#     # Validate selected unit
#     allowed_unit_ids = {
#         unit.id for unit in product.units
#     }

#     if product.unit_id is not None:
#         allowed_unit_ids.add(product.unit_id)

#     if unit_id not in allowed_unit_ids:
#         raise HTTPException(
#             status_code=status.HTTP_400_BAD_REQUEST,
#             detail=(
#                 f"Unit {unit_id} is not associated "
#                 f"with product {product.id}"
#             )
#         )

#     # Create incoming stock movement
#     new_movement = StockMovement(
#         product_id=product.id,
#         unit_id=unit_id,
#         movement_type="IN",
#         quantity=stock_data.quantity,
#         created_by=current_user.id
#     )

#     try:
#         db.add(new_movement)
#         db.commit()
#         db.refresh(new_movement)

#         return new_movement

#     except IntegrityError as e:
#         db.rollback()

#         print(
#             "STOCK DATABASE ERROR:",
#             str(e.orig)
#         )

#         raise HTTPException(
#             status_code=status.HTTP_400_BAD_REQUEST,
#             detail="Stock entry could not be saved due to a database constraint"
#         )

#     except Exception as e:
#         db.rollback()

#         print(
#             "STOCK ENTRY ERROR:",
#             repr(e)
#         )

#         raise HTTPException(
#             status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
#             detail="Unexpected error while saving stock entry"
#         )


# # =========================================================
# # CREATE STOCK ADJUSTMENT
# # =========================================================

# from decimal import Decimal
# from sqlalchemy import case, func
# # also import StockAdjustmentCreate from your schemas


# @router.post(
#     "/adjustment",
#     response_model=StockMovementResponse,
#     status_code=status.HTTP_201_CREATED,
#     dependencies=[Depends(require_page_permission("stock"))]
# )
# def create_stock_adjustment(
#     stock_data: StockAdjustmentCreate,
#     db: Session = Depends(get_db),
#     current_user: User = Depends(get_current_user)
# ):

#     # Find active product
#     product = (
#         db.query(Product)
#         .filter(
#             Product.id == stock_data.product_id,
#             Product.is_active == True
#         )
#         .first()
#     )

#     if not product:
#         raise HTTPException(
#             status_code=status.HTTP_404_NOT_FOUND,
#             detail="Active product not found"
#         )

#     # Use default unit if unit_id was not provided
#     unit_id = (
#         stock_data.unit_id
#         if stock_data.unit_id is not None
#         else product.unit_id
#     )

#     # Validate selected unit
#     allowed_unit_ids = {
#         unit.id for unit in product.units
#     }

#     if product.unit_id is not None:
#         allowed_unit_ids.add(product.unit_id)

#     if unit_id not in allowed_unit_ids:
#         raise HTTPException(
#             status_code=status.HTTP_400_BAD_REQUEST,
#             detail=(
#                 f"Unit {unit_id} is not associated "
#                 f"with product {product.id}"
#             )
#         )

#     # A reduction must not take stock of this product + unit below zero
#     if stock_data.quantity < 0:
#         remaining = (
#             db.query(
#                 func.coalesce(
#                     func.sum(
#                         case(
#                             (StockMovement.movement_type == "OUT", -StockMovement.quantity),
#                             else_=StockMovement.quantity,
#                         )
#                     ),
#                     0,
#                 )
#             )
#             .filter(
#                 StockMovement.product_id == product.id,
#                 StockMovement.unit_id == unit_id,
#             )
#             .scalar()
#         )

#         remaining = Decimal(str(remaining))

#         if remaining + stock_data.quantity < 0:
#             raise HTTPException(
#                 status_code=status.HTTP_400_BAD_REQUEST,
#                 detail=f"Not enough stock to reduce. Available: {remaining}"
#             )

#     # Create stock adjustment movement (quantity is signed)
#     new_movement = StockMovement(
#         product_id=product.id,
#         unit_id=unit_id,
#         movement_type="ADJUSTMENT",
#         quantity=stock_data.quantity,
#         created_by=current_user.id
#     )

#     try:
#         db.add(new_movement)
#         db.commit()
#         db.refresh(new_movement)

#         return new_movement

#     except IntegrityError as e:
#         db.rollback()

#         print(
#             "STOCK ADJUSTMENT DATABASE ERROR:",
#             str(e.orig)
#         )

#         raise HTTPException(
#             status_code=status.HTTP_400_BAD_REQUEST,
#             detail="Stock adjustment could not be saved due to a database constraint"
#         )

#     except Exception as e:
#         db.rollback()

#         print(
#             "STOCK ADJUSTMENT ERROR:",
#             repr(e)
#         )

#         raise HTTPException(
#             status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
#             detail="Unexpected error while adjusting stock"
#         )





from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import case, func
from sqlalchemy.exc import IntegrityError

from app.core.database import get_db
from app.core.security import (
    get_current_user,
    require_page_permission
)

from app.models.products import Product
from app.models.stock_movements import StockMovement
from app.models.units import Unit
from app.models.users import User

from app.schemas.stock_movements import (
    StockMovementCreate,
    StockMovementResponse,
    StockAdjustmentCreate,
    StockEntryUpdate
)


router = APIRouter(
    prefix="/stock",
    tags=["Stock"]
)


# =========================================================
# GET STOCK
# Returns stock separately for each product and unit.
# Only the logged-in company's stock is returned.
# =========================================================

@router.get(
    "/",
    dependencies=[Depends(require_page_permission("stock"))]
)
def get_stock(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    company_id = current_user.company_id

    stock_quantity = func.coalesce(
        func.sum(
            case(
                (
                    StockMovement.movement_type == "OUT",
                    -StockMovement.quantity
                ),
                else_=StockMovement.quantity
            )
        ),
        0
    ).label("remaining_stock")

    # Date of the latest stock IN entry (Products In), so Billing can show
    # a date even when the entry was made on another browser/computer.
    last_entry_at = func.max(
        case(
            (
                (StockMovement.movement_type == "IN")
                & (StockMovement.voucher_item_id.is_(None)),
                StockMovement.created_at
            ),
            else_=None
        )
    ).label("last_entry_at")

    unit_expr = func.coalesce(
        StockMovement.unit_id,
        Product.unit_id
    ).label("unit_id")

    results = (
        db.query(
            Product.id.label("product_id"),
            Product.product_name,
            unit_expr,
            stock_quantity,
            last_entry_at
        )
        .outerjoin(
            StockMovement,
            (
                (Product.id == StockMovement.product_id)
                & (StockMovement.company_id == company_id)
            )
        )
        .filter(
            Product.company_id == company_id,
            Product.is_active == True
        )
        .group_by(
            Product.id,
            Product.product_name,
            Product.unit_id,
            StockMovement.unit_id
        )
        .order_by(
            Product.product_name,
            Product.id,
            StockMovement.unit_id
        )
        .all()
    )

    return [
        {
            "product_id": row.product_id,
            "product_name": row.product_name,
            "unit_id": row.unit_id,
            "remaining_stock": row.remaining_stock,
            "last_entry_at": (
                row.last_entry_at.astimezone().isoformat()
                if row.last_entry_at else None
            )
        }
        for row in results
    ]


# Entry page date/time -> server local time (same clock as created_at).
# Empty values or a future day fall back to now.
def _entry_time(value):
    now = datetime.now()

    if value is None:
        return now

    if value.tzinfo is not None:
        value = value.astimezone().replace(tzinfo=None)

    # A future day is not allowed; keep the time as sent otherwise,
    # so KGS and PCS saved in one click keep the same time.
    if value.date() > now.date():
        return now

    return value


# =========================================================
# CREATE STOCK ENTRY
# Adds incoming stock for a product and selected unit.
# =========================================================

@router.post(
    "/entry",
    response_model=StockMovementResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_page_permission("products_in"))]
)
def create_stock_entry(
    stock_data: StockMovementCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    company_id = current_user.company_id

    product = (
        db.query(Product)
        .filter(
            Product.id == stock_data.product_id,
            Product.company_id == company_id,
            Product.is_active == True
        )
        .first()
    )

    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active product not found"
        )

    unit_id = (
        stock_data.unit_id
        if stock_data.unit_id is not None
        else product.unit_id
    )

    allowed_unit_ids = {
        unit.id for unit in product.units
    }

    if product.unit_id is not None:
        allowed_unit_ids.add(product.unit_id)

    if unit_id not in allowed_unit_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Unit {unit_id} is not associated "
                f"with product {product.id}"
            )
        )

    # Verify unit belongs to this company.
    valid_unit = db.query(Unit).filter(
        Unit.id == unit_id,
        Unit.company_id == company_id,
        Unit.is_active == True
    ).first()

    if not valid_unit:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selected unit is not available"
        )

    new_movement = StockMovement(
        company_id=company_id,
        product_id=product.id,
        unit_id=unit_id,
        movement_type="IN",
        quantity=stock_data.quantity,
        created_by=current_user.id,
        created_at=_entry_time(stock_data.entry_at)
    )

    try:
        db.add(new_movement)
        db.commit()
        db.refresh(new_movement)

        return new_movement

    except IntegrityError as e:
        db.rollback()

        print("STOCK DATABASE ERROR:", str(e.orig))

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Stock entry could not be saved due to a database constraint"
        )

    except Exception as e:
        db.rollback()

        print("STOCK ENTRY ERROR:", repr(e))

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unexpected error while saving stock entry"
        )


# =========================================================
# CREATE STOCK ADJUSTMENT
# =========================================================

@router.post(
    "/adjustment",
    response_model=StockMovementResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_page_permission("stock"))]
)
def create_stock_adjustment(
    stock_data: StockAdjustmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    company_id = current_user.company_id

    product = (
        db.query(Product)
        .filter(
            Product.id == stock_data.product_id,
            Product.company_id == company_id,
            Product.is_active == True
        )
        .first()
    )

    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active product not found"
        )

    unit_id = (
        stock_data.unit_id
        if stock_data.unit_id is not None
        else product.unit_id
    )

    allowed_unit_ids = {
        unit.id for unit in product.units
    }

    if product.unit_id is not None:
        allowed_unit_ids.add(product.unit_id)

    if unit_id not in allowed_unit_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Unit {unit_id} is not associated "
                f"with product {product.id}"
            )
        )

    valid_unit = db.query(Unit).filter(
        Unit.id == unit_id,
        Unit.company_id == company_id,
        Unit.is_active == True
    ).first()

    if not valid_unit:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selected unit is not available"
        )

    # Adjustment quantity cannot be zero.
    if stock_data.quantity == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Adjustment quantity cannot be zero"
        )

    # A reduction must not take this company's stock below zero.
    if stock_data.quantity < 0:
        remaining = (
            db.query(
                func.coalesce(
                    func.sum(
                        case(
                            (
                                StockMovement.movement_type == "OUT",
                                -StockMovement.quantity
                            ),
                            else_=StockMovement.quantity
                        )
                    ),
                    0
                )
            )
            .filter(
                StockMovement.company_id == company_id,
                StockMovement.product_id == product.id,
                StockMovement.unit_id == unit_id
            )
            .scalar()
        )

        remaining = Decimal(str(remaining))

        if remaining + stock_data.quantity < 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Not enough stock to reduce. "
                    f"Available: {remaining}"
                )
            )

    new_movement = StockMovement(
        company_id=company_id,
        product_id=product.id,
        unit_id=unit_id,
        movement_type="ADJUSTMENT",
        quantity=stock_data.quantity,
        created_by=current_user.id
    )

    try:
        db.add(new_movement)
        db.commit()
        db.refresh(new_movement)

        return new_movement

    except IntegrityError as e:
        db.rollback()

        print("STOCK ADJUSTMENT DATABASE ERROR:", str(e.orig))

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Stock adjustment could not be saved due to a database constraint"
        )

    except Exception as e:
        db.rollback()

        print("STOCK ADJUSTMENT ERROR:", repr(e))

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unexpected error while adjusting stock"
        )


# =========================================================
# ENTRY LIST (Products In page)
# Stock IN entries of the whole company, so every user
# with Products In access sees the same list.
# =========================================================

def _entry_row(m):
    return {
        "id": m.id,
        "product_id": m.product_id,
        "unit_id": m.unit_id,
        "quantity": m.quantity,
        "created_by": m.created_by,
        # Server local time with its offset, so browsers show the right time.
        "created_at": m.created_at.astimezone().isoformat()
    }


def _get_entry(db, company_id, entry_id):
    entry = (
        db.query(StockMovement)
        .filter(
            StockMovement.id == entry_id,
            StockMovement.company_id == company_id,
            StockMovement.movement_type == "IN",
            StockMovement.voucher_item_id.is_(None)
        )
        .first()
    )

    if not entry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Entry not found"
        )

    return entry


def _check_stock_after_change(db, company_id, entry, change):
    # change < 0 takes stock out; it must not go below zero.
    if change >= 0:
        return

    remaining = (
        db.query(
            func.coalesce(
                func.sum(
                    case(
                        (
                            StockMovement.movement_type == "OUT",
                            -StockMovement.quantity
                        ),
                        else_=StockMovement.quantity
                    )
                ),
                0
            )
        )
        .filter(
            StockMovement.company_id == company_id,
            StockMovement.product_id == entry.product_id,
            StockMovement.unit_id == entry.unit_id
        )
        .scalar()
    )

    remaining = Decimal(str(remaining))

    if remaining + change < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Not enough stock to reduce. "
                f"Available: {remaining}"
            )
        )


@router.get(
    "/entries",
    dependencies=[Depends(require_page_permission("products_in"))]
)
def get_stock_entries(
    start: datetime,
    end: datetime,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if start.tzinfo is not None:
        start = start.astimezone().replace(tzinfo=None)

    if end.tzinfo is not None:
        end = end.astimezone().replace(tzinfo=None)

    entries = (
        db.query(StockMovement)
        .filter(
            StockMovement.company_id == current_user.company_id,
            StockMovement.movement_type == "IN",
            StockMovement.voucher_item_id.is_(None),
            StockMovement.created_at >= start,
            StockMovement.created_at < end
        )
        .order_by(
            StockMovement.created_at.desc(),
            StockMovement.id.desc()
        )
        .all()
    )

    return [_entry_row(m) for m in entries]


@router.put(
    "/entries/{entry_id}",
    dependencies=[Depends(require_page_permission("products_in"))]
)
def update_stock_entry(
    entry_id: int,
    data: StockEntryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    company_id = current_user.company_id
    entry = _get_entry(db, company_id, entry_id)

    _check_stock_after_change(
        db, company_id, entry, data.quantity - entry.quantity
    )

    try:
        entry.quantity = data.quantity
        db.commit()
        db.refresh(entry)

        return _entry_row(entry)

    except Exception as e:
        db.rollback()

        print("STOCK ENTRY UPDATE ERROR:", repr(e))

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unexpected error while updating stock entry"
        )


@router.delete(
    "/entries/{entry_id}",
    dependencies=[Depends(require_page_permission("products_in"))]
)
def delete_stock_entry(
    entry_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    company_id = current_user.company_id
    entry = _get_entry(db, company_id, entry_id)

    _check_stock_after_change(db, company_id, entry, -entry.quantity)

    try:
        db.delete(entry)
        db.commit()

        return {"id": entry_id, "deleted": True}

    except Exception as e:
        db.rollback()

        print("STOCK ENTRY DELETE ERROR:", repr(e))

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unexpected error while deleting stock entry"
        )
