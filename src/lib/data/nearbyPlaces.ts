/**
 * Named places around Kutumb City, drawn on the map as reference labels. Edit this list freely.
 *
 * source "osm":        position and name from OpenStreetMap (attribution is shown on the map).
 * source "screenshot": name read from the Google Maps screenshot supplied for this project. The
 *                      position is ESTIMATED from that screenshot (0.725 m per pixel, measured from
 *                      its scale bar, relative to the site pin), so expect an error of some metres.
 *                      Replace these with surveyed coordinates when available.
 */
export interface NearbyPlace {
  name: string;
  nameHi?: string;
  lng: number;
  lat: number;
  /** "road" is a plain text label with no pin. */
  kind: "place" | "road";
  source: "osm" | "screenshot";
  /** Falls inside the drawn layout, where its pin would cover plots, so it isn't shown. */
  overSite?: boolean;
}

export const NEARBY_PLACES: NearbyPlace[] = [
  {
    name: "Sunshine English School",
    nameHi: "सनशाइन इंग्लिश स्कूल",
    lng: 82.681152,
    lat: 24.919532,
    kind: "place",
    source: "screenshot",
  },
  {
    name: "Lal Bangla {Brijesh Singh}",
    nameHi: "लाल बंगला {बृजेश सिंह}",
    lng: 82.678309,
    lat: 24.919597,
    kind: "place",
    source: "screenshot",
  },
  {
    name: "Prism Cement - SKEnterprises",
    nameHi: "प्रिज्म सीमेंट - स.के.एंटरप्राइजेज",
    lng: 82.680621,
    lat: 24.917379,
    kind: "place",
    source: "screenshot",
    overSite: true,
  },
  { name: "S.K Enterprises", lng: 82.684483, lat: 24.915593, kind: "place", source: "screenshot" },
  { name: "Mirzapur - Ghorawal Rd", lng: 82.682176, lat: 24.919161, kind: "road", source: "screenshot" },
  { name: "Marihan", lng: 82.67798, lat: 24.92412, kind: "place", source: "osm" },
  { name: "Mishra Clinic", lng: 82.67586, lat: 24.92653, kind: "place", source: "osm" },
  { name: "Upkar Institute Of Paramedical Science", lng: 82.67077, lat: 24.93762, kind: "place", source: "osm" },
  { name: "Patel Hospital", lng: 82.69553, lat: 24.88842, kind: "place", source: "osm" },
];
