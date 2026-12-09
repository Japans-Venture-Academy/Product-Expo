import { encode } from "uqr";

// The one QR code drawer in the app (attendee QR cards and the /stage join
// screen). Drawn on the device as an SVG: no image request, no extra library
// beyond uqr. The caller puts it on a white box with a quiet zone so phone
// cameras pick it up fast.
export function QrCode({ text, label }: { text: string; label: string }) {
  const { data, size } = encode(text, { ecc: "M", border: 0 });
  // One SVG path with a 1×1 square per dark module.
  let path = "";
  data.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) path += `M${x} ${y}h1v1h-1z`;
    }),
  );
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className="block h-auto w-full">
      <path d={path} fill="#000" />
    </svg>
  );
}
