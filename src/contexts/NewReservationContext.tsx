import { createContext, useCallback, useContext, useState, ReactNode } from "react";

interface NewReservationContextValue {
  /** Increments each time openNewReservation() is called; consumers watch this signal. */
  openSignal: number;
  openNewReservation: () => void;
}

const NewReservationContext = createContext<NewReservationContextValue>({
  openSignal: 0,
  openNewReservation: () => {},
});

export const useNewReservation = () => useContext(NewReservationContext);

export const NewReservationProvider = ({ children }: { children: ReactNode }) => {
  const [openSignal, setOpenSignal] = useState(0);
  const openNewReservation = useCallback(() => setOpenSignal((n) => n + 1), []);
  return (
    <NewReservationContext.Provider value={{ openSignal, openNewReservation }}>
      {children}
    </NewReservationContext.Provider>
  );
};