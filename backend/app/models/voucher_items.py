
# from sqlalchemy import (
#     Column,
#     Integer,
#     String,
#     Numeric,
#     ForeignKey,
#     CheckConstraint
# )

# from app.core.database import Base


# class VoucherItem(Base):
#     __tablename__ = "voucher_items"

#     id = Column(Integer, primary_key=True, index=True)

#     voucher_id = Column(
#         Integer,
#         ForeignKey("vouchers.id"),
#         nullable=False
#     )

#     product_id = Column(
#         Integer,
#         ForeignKey("products.id"),
#         nullable=False
#     )

#     unit_id = Column(
#         Integer,
#         ForeignKey("units.id"),
#         nullable=False
#     )

#     product_name_snapshot = Column(String(200), nullable=False)

#     unit_name_snapshot = Column(String(50), nullable=False)

#     quantity = Column(Numeric(15, 3), nullable=False)

#     __table_args__ = (
#         CheckConstraint(
#             "quantity > 0",
#             name="CK_voucher_items_quantity"
#         ),
#     )








from sqlalchemy import (
    Column,
    Integer,
    String,
    Numeric,
    ForeignKey,
    ForeignKeyConstraint,
    CheckConstraint,
)

from app.core.database import Base


class VoucherItem(Base):
    __tablename__ = "voucher_items"

    id = Column(
        Integer,
        primary_key=True,
        index=True,
    )

    company_id = Column(
        Integer,
        ForeignKey("companies.id"),
        nullable=False,
        index=True,
    )

    voucher_id = Column(
        Integer,
        nullable=False,
    )

    product_id = Column(
        Integer,
        nullable=False,
    )

    unit_id = Column(
        Integer,
        nullable=False,
    )

    product_name_snapshot = Column(
        String(200),
        nullable=False,
    )

    unit_name_snapshot = Column(
        String(50),
        nullable=False,
    )

    quantity = Column(
        Numeric(15, 3),
        nullable=False,
    )

    __table_args__ = (
        ForeignKeyConstraint(
            ["company_id", "voucher_id"],
            ["vouchers.company_id", "vouchers.id"],
            name="FK_voucher_items_vouchers_company",
        ),

        ForeignKeyConstraint(
            ["company_id", "product_id"],
            ["products.company_id", "products.id"],
            name="FK_voucher_items_products_company",
        ),

        ForeignKeyConstraint(
            ["company_id", "unit_id"],
            ["units.company_id", "units.id"],
            name="FK_voucher_items_units_company",
        ),

        CheckConstraint(
            "quantity > 0",
            name="CK_voucher_items_quantity",
        ),
    )
