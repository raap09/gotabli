import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Star } from "lucide-react";
import { toast } from "sonner";

interface ReviewFormProps {
  reservationId: string;
  restaurantId: string;
  userId: string;
  onSubmitted: () => void;
}

const ReviewForm = ({ reservationId, restaurantId, userId, onSubmitted }: ReviewFormProps) => {
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (rating === 0) {
      toast.error("Selecione uma avaliação");
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("reviews").insert({
      reservation_id: reservationId,
      restaurant_id: restaurantId,
      user_id: userId,
      rating,
      comment: comment || null,
    });
    setSubmitting(false);

    if (error) {
      if (error.code === "23505") {
        toast.error("Você já avaliou esta reserva");
      } else {
        toast.error("Erro ao enviar avaliação");
      }
    } else {
      toast.success("Avaliação enviada!");
      onSubmitted();
    }
  };

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <p className="text-sm font-medium">Avalie sua experiência</p>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => setRating(star)}
            onMouseEnter={() => setHoveredRating(star)}
            onMouseLeave={() => setHoveredRating(0)}
            className="transition-transform hover:scale-110"
          >
            <Star
              className={`h-6 w-6 ${
                star <= (hoveredRating || rating)
                  ? "fill-yellow-400 text-yellow-400"
                  : "text-muted-foreground"
              }`}
            />
          </button>
        ))}
      </div>
      <Textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Conte como foi sua experiência (opcional)"
        rows={2}
      />
      <Button size="sm" onClick={handleSubmit} disabled={submitting || rating === 0}>
        {submitting ? "Enviando..." : "Enviar avaliação"}
      </Button>
    </div>
  );
};

export default ReviewForm;
