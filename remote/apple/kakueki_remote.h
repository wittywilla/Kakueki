// The connection to someone's own server from away, for iPhone and iPad (remote/src/talk.rs). mobile/tools/remote.sh builds it.
#include <stddef.h>
#include <stdint.h>
/// One question in, one answer out. Waits for the answer, so never call it on the main thread. Give the answer back with kakueki_remote_free.
uint8_t *_Nonnull kakueki_remote(const uint8_t *_Nullable head, size_t head_len, const uint8_t *_Nullable body, size_t body_len, size_t *_Nonnull out);
void kakueki_remote_free(uint8_t *_Nullable answer, size_t len);
