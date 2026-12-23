const base = process.env.PAYPAL_API_URL || 'https://api-m.sandbox.paypal.com';
type PaymentBreakdown = {
    itemTotal: number;
    shipping: number;
    taxTotal: number;
};

export const paypal = {
createOrder: async function createOrder(price:number, orderId?: string, breakdown?: PaymentBreakdown){
        if (!Number.isFinite(price) || price <= 0) throw new Error('PayPal payment amount must be greater than zero');
        if (breakdown && breakdown.itemTotal + breakdown.shipping + breakdown.taxTotal !== Math.round(price * 100)) {
            throw new Error('PayPal amount breakdown does not match the order total');
        }
        const accessToken = await generateAccessToken();
        const url= `${base}/v2/checkout/orders`;
        const response = await fetch(url, {
            method: 'POST',
            headers:{
                'Content-Type': 'application/json',
                Authorization: `Bearer ${accessToken}`
            },
            body: JSON.stringify({
                intent: 'CAPTURE',
                purchase_units:[
                    {
                        custom_id: orderId,
                        amount:{
                            currency_code: 'USD',
                            value: price.toFixed(2),
                            ...(breakdown && {
                                breakdown: {
                                    item_total: { currency_code: 'USD', value: (breakdown.itemTotal / 100).toFixed(2) },
                                    shipping: { currency_code: 'USD', value: (breakdown.shipping / 100).toFixed(2) },
                                    tax_total: { currency_code: 'USD', value: (breakdown.taxTotal / 100).toFixed(2) },
                                },
                            }),
                        },
                    },
                ],
            }),
        });
        return handleResponse(response);
    },
    capturePayment: async function capturePayment(orderId: string){
        const accessToken = await generateAccessToken();
        const url = `${base}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`;
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${accessToken}`,
                'PayPal-Request-Id': `capture-${orderId}`,
            },
        });
        return handleResponse(response)
    }
};
//Generate access token
async function generateAccessToken(){
    const {PAYPAL_CLIENT_ID, PAYPAL_APP_SECRET} = process.env;
    const auth = Buffer.from(`${PAYPAL_CLIENT_ID}:${PAYPAL_APP_SECRET}`).toString('base64');

    const response = await fetch(`${base}/v1/oauth2/token`,{
        method: 'POST',
        body:'grant_type=client_credentials',
        headers:{
            Authorization: `Basic ${auth}`,
            'Content-Type':'application/x-www-form-urlencoded',
        },
    });
    
        const jsonData  = await handleResponse(response);
        return jsonData.access_token;
    
}
async function handleResponse(response: Response){
    if(response.ok){
            return response.json();
        }else{
            const errorMessage = await response.text();
            throw new Error(errorMessage);
        }
}
export {generateAccessToken}
