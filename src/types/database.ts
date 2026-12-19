// Hand-written to match supabase/migrations/0001_init.sql.
// Once your Supabase project exists, replace this file with generated types:
//   pnpm dlx supabase gen types typescript --project-id <project-ref> > src/types/database.ts

type Table<Row, Required extends keyof Row = never> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: [];
};

export type AppRole = "admin" | "staff";
export type CourierId = "yalidine" | "zr" | "noest" | "test";
export type ProductStatus = "draft" | "active" | "archived";
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "returned"
  | "cancelled";
export type CallOutcome = "answered" | "no_answer" | "refused" | "wrong_number";
export type RiskFlag = "duplicate" | "previous_refusal" | "previous_cancel";
export type NotificationStatus = "pending" | "sent" | "failed";
export type DeliveryType = "home" | "desk";
export type PaymentMethod = "cod";

export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  role: AppRole;
  created_at: string;
};

export type StoreSettings = {
  id: number;
  store_name: string;
  notification_email: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  whatsapp_phone: string | null;
  currency: string;
  updated_at: string;
};

export type WilayaRow = {
  code: number;
  name_fr: string;
  name_ar: string;
};

export type ShippingRate = {
  wilaya_code: number;
  home_cents: number | null;
  desk_cents: number | null;
  is_active: boolean;
  updated_at: string;
};

export type CourierCoverage = {
  courier: CourierId;
  wilaya_code: number;
  commune_id: number;
  home_provider_cost_cents: number | null;
  desk_provider_cost_cents: number | null;
  home_available: boolean;
  desk_available: boolean;
  home_cents: number | null;
  desk_cents: number | null;
  is_active: boolean;
};

export type PickupDesk = {
  courier: CourierId;
  id: string;
  name: string;
  address: string;
  communeId: number;
  communeName: string;
};

export type CourierDesk = {
  courier: CourierId;
  desk_id: string;
  wilaya_code: number;
  commune_id: number;
  commune_name: string;
  name: string;
  address: string;
  is_active: boolean;
  verified_at: string | null;
};

export type Category = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  created_at: string;
};

export type Product = {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  collection: string | null;
  description: string | null;
  details: string[];
  size_guide: string | null;
  price_cents: number;
  compare_at_price_cents: number | null;
  status: ProductStatus;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
};

export type ProductVariant = {
  id: string;
  product_id: string;
  sku: string;
  color_name: string | null;
  color_hex: string | null;
  size: string | null;
  price_cents: number | null;
  stock: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
};

export type ProductImage = {
  id: string;
  product_id: string;
  color_name: string | null;
  storage_path: string;
  alt: string;
  sort_order: number;
  created_at: string;
};

export type Customer = {
  id: string;
  email: string | null;
  full_name: string;
  phone: string;
  wilaya_code: number | null;
  created_at: string;
};

export type Order = {
  id: string;
  reference: string;
  customer_id: string | null;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string;
  payment_method: PaymentMethod;
  delivery_type: DeliveryType;
  wilaya_code: number;
  wilaya_name: string;
  commune_id: number;
  commune_name: string;
  address_line1: string | null;
  address_line2: string | null;
  country: string;
  notes: string | null;
  admin_note: string | null;
  risk_flags: RiskFlag[];
  last_call_outcome: CallOutcome | null;
  call_count: number;
  requested_courier: CourierId | null;
  requested_desk: PickupDesk | null;
  assigned_courier: CourierId | null;
  assigned_desk: PickupDesk | null;
  assigned_provider_cost_cents: number | null;
  assignment_version: number;
  courier: CourierId | null;
  courier_tracking: string | null;
  courier_shipment_id: string | null;
  courier_label_url: string | null;
  courier_status: string | null;
  courier_status_at: string | null;
  courier_error: string | null;
  courier_sent_at: string | null;
  courier_reconciliation: "creating" | "create_uncertain" | "cancelling" | "cancel_uncertain" | null;
  courier_operation_at: string | null;
  courier_reconciliation_note: string | null;
  status: OrderStatus;
  currency: string;
  subtotal_cents: number;
  shipping_cents: number;
  total_cents: number;
  notification_status: NotificationStatus;
  notification_error: string | null;
  notified_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CourierAssignmentHistory = {
  id: string;
  order_id: string;
  previous_courier: CourierId | null;
  previous_desk: PickupDesk | null;
  assigned_courier: CourierId;
  assigned_desk: PickupDesk | null;
  provider_cost_cents: number | null;
  customer_agreement: string | null;
  actor_email: string;
  created_at: string;
};

export type OrderItem = {
  id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  variant_label: string | null;
  sku: string | null;
  unit_price_cents: number;
  quantity: number;
  line_total_cents: number;
};

export type OrderCall = {
  id: string;
  order_id: string;
  outcome: CallOutcome;
  note: string | null;
  created_by: string | null;
  created_at: string;
};

export type BlockedPhone = {
  phone: string;
  reason: string | null;
  created_by: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, "id" | "email">;
      store_settings: Table<StoreSettings>;
      categories: Table<Category, "name" | "slug">;
      products: Table<Product, "name" | "slug" | "price_cents">;
      product_variants: Table<ProductVariant, "product_id" | "sku">;
      product_images: Table<ProductImage, "product_id" | "storage_path">;
      customers: Table<Customer, "phone" | "full_name">;
      wilayas: Table<WilayaRow, "code" | "name_fr" | "name_ar">;
      shipping_rates: Table<ShippingRate, "wilaya_code">;
      courier_coverage: Table<CourierCoverage, "courier" | "wilaya_code" | "commune_id">;
      courier_desks: Table<CourierDesk, "courier" | "desk_id" | "wilaya_code" | "commune_id" | "commune_name" | "name" | "address">;
      courier_assignment_history: Table<CourierAssignmentHistory, "order_id" | "assigned_courier" | "actor_email">;
      orders: Table<
        Order,
        | "customer_name"
        | "customer_phone"
        | "wilaya_code"
        | "wilaya_name"
        | "commune_id"
        | "commune_name"
        | "currency"
        | "subtotal_cents"
        | "total_cents"
      >;
      order_items: Table<
        OrderItem,
        | "order_id"
        | "product_name"
        | "unit_price_cents"
        | "quantity"
        | "line_total_cents"
      >;
      order_calls: Table<OrderCall, "order_id" | "outcome">;
      blocked_phones: Table<BlockedPhone, "phone">;
    };
    Views: {
      customer_stats: {
        Row: CustomerStats;
        Relationships: [];
      };
    };
    Functions: {
      set_order_status: { Args: { p_order_id: string; p_status: OrderStatus }; Returns: undefined };
      hit_rate_limit: { Args: { p_key: string; p_max: number; p_window: string }; Returns: boolean };
      admin_dashboard: { Args: { p_days?: number }; Returns: DashboardStats };
      place_order: {
        Args: { p_customer: CheckoutCustomerPayload; p_items: CheckoutItemPayload[] };
        Returns: { new_order_id: string; new_reference: string; new_total_cents: number }[];
      };
      assign_order_courier: {
        Args: { p_order_id: string; p_courier: CourierId; p_desk_id: string | null; p_agreement: string; p_actor: string; p_version: number };
        Returns: undefined;
      };
      delivery_offers: {
        Args: { p_wilaya_code: number; p_commune_id: number; p_couriers: CourierId[] };
        Returns: { courier: CourierId; home_cents: number | null; desk_cents: number | null; desks: PickupDesk[] }[];
      };
    };
    Enums: {
      app_role: AppRole;
      product_status: ProductStatus;
      order_status: OrderStatus;
      call_outcome: CallOutcome;
      notification_status: NotificationStatus;
      delivery_type: DeliveryType;
      payment_method: PaymentMethod;
    };
    CompositeTypes: Record<string, never>;
  };
};

export type CheckoutCustomerPayload = {
  name: string;
  phone: string;
  email: string | null;
  wilaya_code: number;
  commune_id: number;
  commune_name: string;
  delivery_type: DeliveryType;
  requested_courier: CourierId;
  requested_desk: PickupDesk | null;
  quoted_shipping_cents: number;
  quoted_total_cents: number;
  address_line1: string | null;
  address_line2: string | null;
  notes: string | null;
};

export type CustomerStats = {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  wilaya_code: number | null;
  wilaya_name: string | null;
  created_at: string;
  orders_count: number;
  total_spent_cents: number;
  last_order_at: string | null;
};

export type DashboardStats = {
  revenue_cents: number;
  orders: number;
  pending: number;
  to_ship: number;
  failed_emails: number;
  low_stock: number;
  active_products: number;
  daily: { day: string; revenue_cents: number; orders: number }[];
  top_wilayas: { wilaya_code: number; wilaya_name: string; orders: number }[];
};

export type CheckoutItemPayload = { variant_id: string; quantity: number };
