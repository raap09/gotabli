import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Sparkles, Clock, Users, Check, Star } from "lucide-react";
import type { Experience } from "@/hooks/useExperiences";
import { computeExperienceFee } from "@/lib/platformFee";

interface ExperienceSelectorProps {
  experiences: Experience[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  peopleCount: number;
}

const formatCents = (cents: number) =>
  `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

const ExperienceSelector = ({ experiences, selectedIds, onToggle, peopleCount }: ExperienceSelectorProps) => {
  if (experiences.length === 0) return null;

  const closedExperiences = experiences.filter((e) => e.type === "closed");
  const addonExperiences = experiences.filter((e) => e.type === "addon");

  const getTotal = (exp: Experience) => {
    const qty = exp.pricing_type === "per_person" ? peopleCount : 1;
    return exp.requires_prepayment !== false
      ? computeExperienceFee(exp.price_cents, qty, exp.platform_fee_payer ?? "restaurant").guestTotalCents
      : exp.price_cents * qty;
  };

  const renderCard = (exp: Experience) => {
    const isSelected = selectedIds.includes(exp.id);
    const total = getTotal(exp);
    const spotsLabel = exp.max_participants
      ? `${exp.max_participants} lugares`
      : null;

    return (
      <Card
        key={exp.id}
        className={`cursor-pointer transition-all ${
          isSelected
            ? "ring-2 ring-primary border-primary bg-primary/5"
            : "hover:border-primary/40"
        }`}
        onClick={() => onToggle(exp.id)}
      >
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            {exp.image_url ? (
              <img
                src={exp.image_url}
                alt={exp.name}
                className="h-16 w-16 rounded-lg object-cover flex-shrink-0"
              />
            ) : (
              <div className="h-16 w-16 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Sparkles className="h-6 w-6 text-primary" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h4 className="font-semibold text-sm truncate">{exp.name}</h4>
                {spotsLabel && (
                  <Badge variant="secondary" className="text-[10px] shrink-0">
                    <Star className="h-2.5 w-2.5 mr-0.5" />
                    {spotsLabel}
                  </Badge>
                )}
              </div>
              {exp.description && (
                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                  {exp.description}
                </p>
              )}
              <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-0.5">
                  <Clock className="h-3 w-3" />
                  {exp.duration_minutes}min
                </span>
                <span className="font-semibold text-foreground">
                  {formatCents(total)}
                  {exp.pricing_type === "per_person" && peopleCount > 1 && (
                    <span className="font-normal text-muted-foreground ml-1">
                      ({formatCents(exp.price_cents)}/pessoa)
                    </span>
                  )}
                </span>
                {exp.requires_prepayment !== false && exp.platform_fee_payer === "guest" && (
                  <span className="text-[10px]">inclui taxa de serviço GoTabli</span>
                )}
                {exp.requires_prepayment === false && (
                  <Badge variant="outline" className="text-[10px] ml-1">Pago no local</Badge>
                )}
              </div>
            </div>
            <div className={`mt-1 flex h-5 w-5 items-center justify-center rounded-full border-2 shrink-0 transition-colors ${
              isSelected ? "bg-primary border-primary" : "border-muted-foreground/30"
            }`}>
              {isSelected && <Check className="h-3 w-3 text-primary-foreground" />}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-3">
      {closedExperiences.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-primary" />
            Experiências exclusivas
          </p>
          <div className="space-y-2">
            {closedExperiences.map(renderCard)}
          </div>
        </div>
      )}
      {addonExperiences.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium">
            Adicione à sua reserva
          </p>
          <div className="space-y-2">
            {addonExperiences.map(renderCard)}
          </div>
        </div>
      )}
    </div>
  );
};

export default ExperienceSelector;
