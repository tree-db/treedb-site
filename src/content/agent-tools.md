## MCP tools in treedb-repo-mcp v0.22.0

The full profile exposes the following tools. The `code`, `review` (`--profile=review`, `<8.5 KB` single-repo schema), and `docs` profiles expose smaller sets. Use the installed server’s `tools/list` response for the complete schema.

For code tied to a commit, use a SHA or `HEAD` as `ref`. The server checks the indexed base and overlays committed changes when it can verify the requested snapshot. If verification fails, report the error and check repository status before retrying. Uncommitted work is outside that snapshot.

| Tool | Purpose | Selected arguments |
| --- | --- | --- |
| `list_repos` | List mounted repositories and their freshness | None |
| `register_repo` | Mount a local folder or GitHub repository | `path`, `github_repo`, `pinned`, `wait_lexical_sec` |
| `remove_repo` | Unmount a repository, optionally deleting its local index | `repo`, `delete_data` |
| `register_turn` | Record an agent’s current task or outcome | `agent_id`, `status`, `lane`, `current_work`, `work_summary` |
| `batch_query` | Execute multiple read-only MCP lookups in one round trip | `repo`, `queries` |
| `review_context` | Assemble diff-aware PR symbols, untouched callers, boundary/CI/test/co-change/clone signals, drift-checked memories and 7 `<= 16 KiB` paged views (`outline`, `evidence`, `hunks`, `symbols`, `callers`, `tests`, `memories`) | `repo`, `base_ref`, `ref`, `view`, `offset`, `page_token`, `depth`, `include_tests`, `include_memory` |
| `search` | Search across sources | `query`, `repo`, `sources`, `ref`, `top_k` |
| `search_code` | Find repository passages | `query`, `repo`, `ref`, `path_prefix`, `response_mode` |
| `search_github` | Find issues, pull requests, comments and reviews | `query`, `repo`, `scope`, `exclude_bots`, `updated_before` |
| `list_github_open` | List open work | `repo`, `scope`, `label`, `limit` |
| `phrase_search` | Find exact or nearby words | `phrase`, `repo`, `ref`, `slop` |
| `find_symbol` | Locate definitions | `name`, `repo`, `ref`, `defs_only` |
| `code_graph` | Trace callers, callees and paths between symbols | `symbol`, `target`, `repo`, `ref`, `mode`, `depth` |
| `doc_graph` | Trace document citations and paths | `mode`, `path`, `repo`, `target_path`, `depth` |
| `query_facts` | Query structured records | `query`, `repo`, `namespace`, `attr`, `value` |
| `get_file_context` | Read a file or range of lines | `repo`, `ref`, `path`, `paths`, `start_line`, `end_line` |
| `get_github_thread` | Read a discussion with comments and reviews | `repo`, `number`, `limit`, `offset` |
| `memory_retain` | Record a finding with supporting paths and symbols | `repo`, `kind`, `body`, `linked_paths`, `linked_symbols`, `linked_commit_sha` |
| `memory_recall` | Find previous work and check for drift | `query`, `repo`, `ref`, `namespace`, `linked_path` |
| `memory_link` | Connect related findings and entities | `repo`, `src`, `dst`, `relation` |
| `memory_graph` | Traverse those links | `repo`, `entity`, `hops`, `direction`, `max_edges` |
| `memory_handoff` | Save progress and next steps on a branch | `repo`, `branch`, `summary`, `completed`, `next_steps` |
| `memory_pack` | Read the handoff and relevant memories | `repo`, `branch`, `query`, `max_tokens` |
| `memory_consolidate` | Review duplicate and stale entries | `repo`, `dry_run`, `include_turn_promotions` |
| `memory_invalidate` | Retire an obsolete entry | `id`, `reason`, `superseded_by` |
| `agent_activity` | See current agents and work | `repo`, `limit`, `since_minutes` |
| `agent_message` | Exchange task updates | `action`, `from_agent_id`, `to_agent_id`, `body` |
| `agent_lease` | Coordinate work on shared paths | `action`, `agent_id`, `repo`, `owned_paths`, `lease_id` |
| `compute_host` | Report host capacity and load | `action`, `host_id`, `mem_avail_gb`, `load1` |
| `compute_lease` | Reserve or release compute capacity | `action`, `agent_id`, `workload`, `auto_pick`, `lease_id` |
| `sync_now` | Update an index | `target_repo`, `repo`, `github`, `maintain` |
| `search_traces` | Find recorded sessions | `q`, `agent_id`, `session_id`, `repo` |
| `get_trace` | Inspect events in a trace | `trace_id`, `op_name`, `tail`, `q` |
| `status` | Check commit lag and index health | `repo` |
