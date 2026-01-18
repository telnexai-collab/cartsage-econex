/**
 * Razorpay Checkout Hook
 * Real production integration with Razorpay payment gateway
 */

declare global {
    interface Window {
        Razorpay: any;
    }
}

interface RazorpayOptions {
    amount: number;
    currency: string;
    orderId: string;
    name: string;
    description: string;
    prefill?: {
        name?: string;
        email?: string;
        contact?: string;
    };
    notes?: Record<string, string>;
    theme?: {
        color?: string;
    };
}

interface PaymentResult {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
}

export const RAZORPAY_KEY = process.env.NEXT_PUBLIC_RAZORPAY_KEY || 'rzp_test_demo';

export function useRazorpay() {
    const openCheckout = (
        options: RazorpayOptions,
        onSuccess: (result: PaymentResult) => void,
        onError: (error: any) => void
    ) => {
        if (typeof window === 'undefined' || !window.Razorpay) {
            onError(new Error('Razorpay not loaded'));
            return;
        }

        const rzp = new window.Razorpay({
            key: RAZORPAY_KEY,
            amount: options.amount * 100, // Convert to paise
            currency: options.currency || 'INR',
            name: options.name || 'CartSage',
            description: options.description || 'Pro Subscription',
            order_id: options.orderId,
            prefill: options.prefill || {},
            notes: options.notes || {},
            theme: {
                color: options.theme?.color || '#10b981'
            },
            handler: function (response: PaymentResult) {
                onSuccess(response);
            },
            modal: {
                ondismiss: function () {
                    onError(new Error('Payment cancelled by user'));
                }
            }
        });

        rzp.on('payment.failed', function (response: any) {
            onError(response.error);
        });

        rzp.open();
    };

    return { openCheckout };
}

/**
 * Create order and open Razorpay checkout
 */
export async function initiatePayment(
    userId: string,
    product: string,
    paymentMethod: string,
    onSuccess: (result: any) => void,
    onError: (error: any) => void
) {
    try {
        // Step 1: Create order on backend
        const orderRes = await fetch('http://localhost:8000/api/v1/payments/create-order', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user_id: userId,
                product: product,
                payment_method: paymentMethod
            })
        });

        if (!orderRes.ok) {
            throw new Error('Failed to create order');
        }

        const order = await orderRes.json();

        // Step 2: Open Razorpay checkout
        if (typeof window !== 'undefined' && window.Razorpay) {
            const rzp = new window.Razorpay({
                key: RAZORPAY_KEY,
                amount: order.amount_inr * 100,
                currency: 'INR',
                name: 'CartSage',
                description: product === 'pro_monthly' ? 'Pro Monthly Subscription' : 'SAGE Tokens',
                order_id: order.razorpay_order_id,
                prefill: {},
                theme: { color: '#10b981' },
                handler: async function (response: PaymentResult) {
                    // Step 3: Verify payment on backend
                    const verifyRes = await fetch('http://localhost:8000/api/v1/payments/verify', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature,
                            user_id: userId,
                            product: product
                        })
                    });

                    if (verifyRes.ok) {
                        const result = await verifyRes.json();
                        onSuccess(result);
                    } else {
                        onError(new Error('Payment verification failed'));
                    }
                },
                modal: {
                    ondismiss: () => onError(new Error('Payment cancelled'))
                }
            });

            rzp.on('payment.failed', (response: any) => {
                onError(response.error);
            });

            rzp.open();
        } else {
            onError(new Error('Razorpay not loaded'));
        }
    } catch (err) {
        onError(err);
    }
}
