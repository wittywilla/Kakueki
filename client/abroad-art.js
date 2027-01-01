// Rooms for the quests about visiting and living in Japan, drawn with the pieces in art.js.
export const abroadRooms = ({ room, r, c, t, p, ln, windowAt, plant, shelf3, who }) => ({
  // Somebody on the other end of a phone: their desk, seen in a big bubble.
  'call-room': o => r(0, 0, 400, 240, '#DCE6F2') + r(0, 172, 400, 68, '#B9C6D8') + c(284, 116, 92, '#F7F9FC', 'stroke="#8FA3BD" stroke-width="3"') + c(178, 150, 9, '#F7F9FC', 'stroke="#8FA3BD" stroke-width="2"') + c(158, 164, 5, '#F7F9FC', 'stroke="#8FA3BD" stroke-width="2"') + who(284, 118, .95, o.npc || 'bear') + r(226, 166, 116, 24, '#6B7C98', 5) + r(252, 150, 26, 18, '#2E3A53', 3) + r(290, 150, 26, 18, '#2E3A53', 3),
});
