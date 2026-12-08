import saved from "./room-labels.json";

/** What the landing page's 3D model shows when a room is hovered, keyed by the model's object name. */
export type RoomLabels = Record<string, { number: string; name: string }>;

type ApiRoom = { roomNumber: string; roomName: string | null; modelObjectId: string | null };

/**
 * Room numbers and names for the landing page, fetched once when the site is built so
 * visitors never wait on the backend. Render can take over a minute to wake up, so if
 * it doesn't answer in time the build uses the copy saved in room-labels.json.
 */
export async function getRoomLabels(): Promise<RoomLabels> {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!base) return saved;
  try {
    const response = await fetch(`${base.replace(/\/+$/, "")}/api/rooms`, {
      cache: "force-cache",
      signal: AbortSignal.timeout(45_000),
    });
    if (!response.ok) return saved;
    const rooms = (await response.json()) as ApiRoom[];
    const labels: RoomLabels = {};
    for (const room of rooms) {
      if (room.modelObjectId) labels[room.modelObjectId] = { number: room.roomNumber, name: room.roomName?.trim() ?? "" };
    }
    return Object.keys(labels).length ? labels : saved;
  } catch {
    return saved;
  }
}
