import { MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { getStoreContact, whatsappLink } from "@/lib/store/contact";

// Renders nothing until a WhatsApp number is set in Admin > Settings.
export async function WhatsAppLink({
  message,
  label = "Questions? Chat with us on WhatsApp",
  className,
}: {
  message?: string;
  label?: string;
  className?: string;
}) {
  const { whatsappPhone } = await getStoreContact();
  if (!whatsappPhone) return null;
  return (
    <a
      href={whatsappLink(whatsappPhone, message)}
      target="_blank"
      rel="noreferrer"
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full border border-[#25D366]/40 px-5 py-2.5 text-sm font-medium text-[#128C7E] transition-colors hover:bg-[#25D366]/10",
        className,
      )}
    >
      <MessageCircle className="size-4" aria-hidden />
      {label}
    </a>
  );
}
