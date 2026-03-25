import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkles, Clock, Users, ChevronLeft, AlertCircle } from "lucide-react";
import type { Experience } from "@/hooks/useExperiences";

interface ExperienceCatalogProps {
  experiences: Experience[];
  onSelect: (experience: Experience) => void;
  onBack: () => void;
  restaurantName: string;
}

const formatCents = (cents: number) =>
  `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

const ExperienceCatalog = ({ experiences, onSelect, onBack, restaurantName }: ExperienceCatalogProps) => {
  if (experiences.length === 0) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" /> Voltar
        </button>
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <AlertCircle className="h-10 w-10 text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">
            Sem experiências disponíveis no momento.
          </p>
          <Button variant="outline" className="mt-4" onClick={onBack}>
            Reservar mesa
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Voltar
      </button>

      <div className="text-center space-y-1">
        <h2 className="text-lg font-bold flex items-center justify-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          Escolha sua experiência
        </h2>
        <p className="text-sm text-muted-foreground">
          Selecione o que você quer viver no {restaurantName}
        </p>
      </div>

      <div className="space-y-3">
        {experiences.map((exp) => {
          const spotsLabel = exp.max_participants
            ? `${exp.max_participants} lugares`
            : null;

          return (
            <Card
              key={exp.id}
              className="cursor-pointer transition-all hover:border-primary/50 hover:shadow-md active:scale-[0.98]"
              onClick={() => onSelect(exp)}
            >
              <CardContent className="p-0">
                {exp.image_url && (
                  <img
                    src={exp.image_url}
                    alt={exp.name}
                    className="h-40 w-full rounded-t-lg object-cover"
                  />
                )}
                <div className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-base">{exp.name}</h3>
                      {exp.description && (
                        <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                          {exp.description}
                        </p>
                      )}
                    </div>
                    {exp.type === "closed" && (
                      <Badge className="shrink-0 bg-primary text-primary-foreground text-[10px]">
                        Exclusivo
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {exp.duration_minutes}min
                    </span>
                    {spotsLabel && (
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {spotsLabel}
                      </span>
                    )}
                    {exp.requires_prepayment === false && (
                      <Badge variant="outline" className="text-[10px]">Pago no local</Badge>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-lg font-bold text-primary">
                      {formatCents(exp.price_cents)}
                      <span className="text-xs font-normal text-muted-foreground ml-1">
                        {exp.pricing_type === "per_person" ? "/pessoa" : "/reserva"}
                      </span>
                    </span>
                    <Button size="sm" variant="default">
                      Selecionar
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default ExperienceCatalog;
