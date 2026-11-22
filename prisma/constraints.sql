-- Anti doble-reserva a nivel de BD (defensa PRIMARIA, complementa el recheck
-- transaccional de lib/booking/create.ts). Idempotente: seguro de re-ejecutar en
-- cada arranque del contenedor vía `prisma db execute`. Solo Postgres.
--
-- NOTA: tsrange (NO tstzrange) porque Booking.startAt/endAt son `timestamp` sin
-- zona (Prisma DateTime); tstzrange exige timestamptz y su cast no es IMMUTABLE,
-- lo que impediría crear el constraint. Rango '[)' = semiabierto, permite citas
-- consecutivas (fin de una == inicio de la siguiente).

CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_no_overlap') THEN
    BEGIN
      ALTER TABLE "Booking"
        ADD CONSTRAINT booking_no_overlap
        EXCLUDE USING gist (
          "barberId" WITH =,
          tsrange("startAt", "endAt", '[)') WITH &&
        )
        WHERE (status IN ('pending', 'confirmed', 'completed'));
      RAISE NOTICE 'booking_no_overlap creado';
    EXCEPTION WHEN others THEN
      -- No abortar el arranque si hay solapes preexistentes: se registra y la app
      -- sigue con el recheck transaccional hasta que se limpien los datos.
      RAISE WARNING 'No se pudo crear booking_no_overlap (¿solapes preexistentes?): %', SQLERRM;
    END;
  END IF;
END $$;
