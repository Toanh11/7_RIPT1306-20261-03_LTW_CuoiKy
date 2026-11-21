export const calculateDiscount = (voucher, subtotal) => {
    if (subtotal <= 0) return 0;

    let amount;

    if (voucher.discountType === "percent") {
        amount = Math.round((subtotal * voucher.discountValue) / 100);
        if (voucher.maxDiscountAmount != null) {
            amount = Math.min(amount, voucher.maxDiscountAmount);
        }
    } 
    else {
        amount = voucher.discountValue; 
    }

    // Không giảm quá tổng tiền của đơn
    return Math.max(0, Math.min(amount, subtotal));
};

export const calculateTotals = ({ ticketAmount, comboAmount, discountAmount = 0 }) => {
    const subtotal = ticketAmount + comboAmount;
    return {
        combo_amount: comboAmount,
        discount_amount: discountAmount,
        total_amount: subtotal - discountAmount,
    };
};