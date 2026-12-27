import "server-only";

const ADDRESS_API = "https://ws.geonorge.no/adresser/v1/sok";
const ONE_WEEK = 60 * 60 * 24 * 7;

export type Coordinates = { lat: number; lon: number };

type AddressHit = {
  adressenavn: string;
  kommunenavn: string;
  representasjonspunkt: Coordinates;
};

async function searchAddresses(query: string, fuzzy: boolean) {
  const params = new URLSearchParams({
    sok: query,
    fuzzy: String(fuzzy),
    treffPerSide: "1000",
    filtrer:
      "adresser.adressenavn,adresser.kommunenavn,adresser.representasjonspunkt",
  });
  const response = await fetch(`${ADDRESS_API}?${params}`, {
    next: { revalidate: ONE_WEEK },
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    throw new Error(`Kartverket address search failed: ${response.status}`);
  }

  return ((await response.json()) as { adresser: AddressHit[] }).adresser;
}

function middle(values: number[]) {
  return values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
}

/** Picks the address closest to the middle of the best matching street. */
function findStreetCentre(hits: AddressHit[]): Coordinates | null {
  if (hits.length === 0) return null;

  const [{ adressenavn, kommunenavn }] = hits;
  const points = hits
    .filter(
      (hit) =>
        hit.adressenavn === adressenavn && hit.kommunenavn === kommunenavn,
    )
    .map((hit) => hit.representasjonspunkt);
  const lat = middle(points.map((point) => point.lat));
  const lon = middle(points.map((point) => point.lon));
  // A degree of longitude is about half a degree of latitude around Oslo.
  const distance = (point: Coordinates) =>
    (point.lat - lat) ** 2 + ((point.lon - lon) / 2) ** 2;

  return points.reduce((best, point) =>
    distance(point) < distance(best) ? point : best,
  );
}

/** Looks up a free-text Norwegian address. Returns null when it is not found. */
export async function geocodeAddress(
  location: string,
): Promise<Coordinates | null> {
  const query = location.replace(/[.,]+/g, " ").replace(/\s+/g, " ").trim();
  if (!query) return null;

  try {
    const exactHits = await searchAddresses(query, false);
    if (exactHits.length > 0) return findStreetCentre(exactHits);

    // Tolerate small spelling mistakes and wrong postal codes from the CMS.
    const withoutPostalCode = query.replace(/\b\d{4}\b/, "").replace(/\s+/g, " ");
    return findStreetCentre(await searchAddresses(withoutPostalCode, true));
  } catch (error) {
    console.error(`Could not geocode "${location}"`, error);
    return null;
  }
}
