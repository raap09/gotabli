import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const modalTitles: Record<string, string> = {
  default: "Garantir condição Abrasel",
  founder: "Garantir vaga Founder Restaurant",
  member: "Aderir ao Member Abrasel",
  trial: "Começar teste grátis",
};

const DEFAULT_DESCRIPTION =
  "Preencha os dados abaixo e nossa equipe entrará em contato em até 2 horas";
const DEFAULT_SUBMIT_LABEL = "Quero garantir minha vaga";

const emptyForm = { name: "", restaurant: "", whatsapp: "", email: "" };

type LeadCaptureDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  variant?: string;
  title?: string;
  description?: string;
  submitLabel?: string;
  source?: string;
  successTitle?: string;
  successText?: string;
};

const LeadCaptureDialog = ({
  open,
  onOpenChange,
  variant = "default",
  title,
  description,
  submitLabel,
  source = "abrasel",
  successTitle,
  successText,
}: LeadCaptureDialogProps) => {
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const successTimeoutRef = useRef<number | null>(null);

  const clearSuccessTimeout = () => {
    if (successTimeoutRef.current !== null) {
      clearTimeout(successTimeoutRef.current);
      successTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    if (open) {
      setSubmitted(false);
    } else {
      clearSuccessTimeout();
    }
    // cleanup: runs when `open` flips to false and on unmount
    return clearSuccessTimeout;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from("abrasel_leads" as any).insert({
        name: form.name,
        restaurant_name: form.restaurant,
        whatsapp: form.whatsapp,
        email: form.email,
        plan_variant: variant,
        source,
      } as any);
      if (error) throw error;
      setSubmitted(true);
      clearSuccessTimeout();
      successTimeoutRef.current = window.setTimeout(() => {
        successTimeoutRef.current = null;
        onOpenChange(false);
        setForm(emptyForm);
        setSubmitted(false);
      }, 2500);
    } catch (err) {
      console.error("Error saving lead:", err);
      toast.error("Erro ao enviar. Tente novamente.");
    }
  };

  const resolvedTitle =
    title ?? modalTitles[variant] ?? modalTitles.default;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[500px] rounded-[20px] p-10 sm:p-12">
        <DialogHeader>
          <DialogTitle className="font-serif text-[28px] font-bold">
            {resolvedTitle}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {description ?? DEFAULT_DESCRIPTION}
          </DialogDescription>
        </DialogHeader>

        {submitted ? (
          <div className="py-8 text-center">
            <div
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-full"
              style={{ background: "#10b981" }}
            >
              <Check className="h-8 w-8 text-white" />
            </div>
            <p className="mt-4 font-serif text-lg font-bold">{successTitle ?? "Obrigado!"}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {successText ?? "Nossa equipe entrará em contato em até 2 horas."}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">
                Seu nome
              </label>
              <Input
                placeholder="Ex: João Silva"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">
                Nome do restaurante
              </label>
              <Input
                placeholder="Ex: Restaurante Sabor & Arte"
                value={form.restaurant}
                onChange={(e) =>
                  setForm({ ...form, restaurant: e.target.value })
                }
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">
                WhatsApp
              </label>
              <Input
                type="tel"
                placeholder="Ex: (11) 99999-9999"
                value={form.whatsapp}
                onChange={(e) =>
                  setForm({ ...form, whatsapp: e.target.value })
                }
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">
                E-mail
              </label>
              <Input
                type="email"
                placeholder="Ex: joao@restaurante.com.br"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <Button
              type="submit"
              className="w-full rounded-full py-3 text-base font-semibold text-white"
              style={{ background: "#e85d3f" }}
            >
              {submitLabel ?? DEFAULT_SUBMIT_LABEL}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default LeadCaptureDialog;
