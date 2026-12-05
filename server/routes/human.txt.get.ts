/** Common misspelling of humans.txt. */
export default defineEventHandler(event => sendRedirect(event, '/humans.txt', 301))
