
export type Role='buyer'|'seller'|'admin';
export type ProductType='digital'|'physical';
export type ProductStatus='pending'|'approved'|'rejected';
export type OrderStatus='pending_payment'|'paid'|'processing'|'shipped'|'delivered'|'cancelled'|'refunded';
export type PaymentStatus='pending'|'paid'|'rejected'|'refunded';
export interface Profile{ id:string; email:string; full_name:string|null; role:Role; avatar_url?:string|null; is_suspended?:boolean; created_at:string }
export interface Category{ id:string; name:string; slug:string; icon:string; image?:string; parent_id?:string|null }
export interface Shop{ id:string; owner_id:string; name:string; slug:string; description:string; logo_url?:string; banner_url?:string; rating:number; sales:number; is_approved:boolean; created_at:string }
export interface Product{ id:string; shop_id:string; category_id:string; title:string; description:string; price:number; compare_at_price?:number|null; product_type:ProductType; status:ProductStatus; stock:number; shipping_fee:number; digital_file_path?:string|null; rating:number; review_count:number; sales:number; created_at:string; images:{id:string;url:string;alt?:string}[]; shop?:Shop; category?:Category; /** True for products loaded live from Supabase (never for the seed demo catalogue). */ is_live?:boolean }
export interface CartItem{ product:Product; qty:number }
export interface Order{ id:string; buyer_id:string; total:number; status:OrderStatus; payment_status:PaymentStatus; shipping_address_id?:string|null; created_at:string; items:OrderItem[] }
export interface OrderItem{ id:string; order_id:string; product_id:string; product_title:string; price:number; qty:number; product_type:ProductType; product?:Product }
export interface Review{ id:string; product_id:string; user_id:string; user_name:string; rating:number; comment:string; created_at:string }
export interface ShippingAddress{ id:string; user_id:string; label:string; full_name:string; phone:string; address_line1:string; city:string; state:string; postal_code:string; country:string; is_default:boolean }
export interface Shipment{ id:string; order_id:string; tracking_number:string|null; carrier:string|null; status:string; shipped_at?:string|null; delivered_at?:string|null }
