# HTML/CSS capture and Bedrock input limits

Research date: 2026-12-09. This is a research note, not an approved design or a product-code change. No paid inference or dataset query was run for this research.

## Findings

There is no evidence that either the former 100 KiB snapshot / 256 KiB request limits or the current 2 MiB / 4 MiB limits cover a specified percentage of websites. The defensible limits concern **complete model-call tokens** and **serialized HTTP-body bytes**, which are different from captured HTML/CSS bytes. Public page-weight statistics cannot establish this extension's coverage without measuring its actual capture output.

| Role | Configured model | AWS context window | AWS maximum output | Current application output allowance |
| --- | --- | --- | --- | --- |
| Agent | `us.anthropic.claude-haiku-5-5` | 1M tokens | 128K tokens | 2,048 tokens |
| Programmer | `us.anthropic.claude-sonnet-5-5` | 1M tokens | 128K tokens | 8,192 tokens |
| Reviewer | `us.anthropic.claude-sonnet-5-5` | 1M tokens | 128K tokens | 2,048 tokens |

Both exact AWS model cards list the `us.` inference profiles and Converse support. Both mark token counting **unsupported on `bedrock-runtime`** and **supported on `bedrock-mantle`**. [AWS Haiku 5.5 model card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-anthropic-claude-haiku-5-5.html), [AWS Sonnet 5.5 model card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-anthropic-claude-sonnet-5-5.html).

Application values are from [settings.py](../../services/common/settings.py) and [bedrock_client.py](../../services/common/bedrock_client.py), inspected on the research date. Environment overrides can select different models; the table then needs revalidation.

## Context is shared by input and output

System instructions, messages, tool definitions, and generated output—including thinking—consume context. Thinking is part of the output allowance, not extra capacity. Anthropic describes overflow behavior for newer models: input beyond the window is rejected; input plus requested output beyond it can be accepted but stop when context fills. Reserving the whole output allowance avoids deliberately relying on that truncation. [Anthropic context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows).

Using a conservative decimal interpretation of the published **1M** as **1,000,000 tokens**, the arithmetic ceilings for total input are:

- Programmer: `1,000,000 - 8,192 = 991,808` tokens.
- Agent and Reviewer: `1,000,000 - 2,048 = 997,952` tokens.

These are derived ceilings, not recommended operating targets or exact boundary measurements. The AWS cards publish “1M,” not an integer boundary specification. Do not substitute 1,048,576 based on binary byte units. Token-count uncertainty and any platform-added content require headroom; the sources do not specify a mandatory numeric margin.

Count the complete role-specific input each time. The Programmer includes the request, attempt, latest proposal, and findings; the Reviewer receives the proposal. An initial request that fits does not prove a correction fits. See [agent_workflow.py](../../services/agent/agent_workflow.py), [validation_api.py](../../services/validation/validation_api.py), and [bedrock_client.py](../../services/common/bedrock_client.py).

## Token counting: documented path and observed blocker

AWS documents the alternative for models without runtime counting:

- `POST https://bedrock-mantle.{region}.api.aws/anthropic/v1/messages/count_tokens`.
- Anthropic request shape with base `model`, `messages`, and optional `system`/`tools`; use `anthropic.claude-haiku-5-5` or `anthropic.claude-sonnet-5-5`, rather than assuming the `us.` runtime profile is accepted there.
- Bedrock API key in `x-api-key`, or SigV4 with service `bedrock-mantle`.
- Permission `bedrock-mantle:CountTokens`, scoped to the Mantle project resource, such as `project/default`.
- The AWS runtime SDK's `count_tokens` method does not target this endpoint. AWS documents token counting as free.

Source: [AWS token counting guide](https://docs.aws.amazon.com/bedrock/latest/userguide/count-tokens.html).

The coordinating agent performed a read-only probe on the research date using the existing Bedrock API key, `us-east-1`, both base model IDs, and a tiny public sample. Both returned **HTTP 403**, error type **`permission_error`**, with no `input_tokens`. No inference, key changes, or IAM changes were made. The documented mechanism therefore exists, but this project's current credential configuration did not authorize it. The exact permission/configuration cause was not established by the error alone.

Anthropic also warns that a count is an estimate and can differ slightly from inference. Newer model tokenizers differ from older ones; count against the intended model. For Converse, translate the actual system and text-message contents to the documented counting shape and validate equivalence; do not count the outer HTTP JSON as if every transport character were model input. [Anthropic token counting](https://platform.claude.com/docs/en/build-with-claude/token-counting).

## Transport bytes: use the actual serialized call

Anthropic's Bedrock runtime guide explicitly covers **InvokeModel and Converse** and states a **20 MB request-payload limit**. Its API overview repeats 20 MB for Bedrock. A conservative application interpretation is **20,000,000 serialized body bytes**, approximately **19.07 MiB**. This is a provider-documented ceiling, not a verified exact AWS Converse boundary. [Anthropic Bedrock runtime guide](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy), [Anthropic API overview](https://platform.claude.com/docs/en/api/overview).

AWS documents a maximum `InvokeModel.body` length of **25,000,000**. That different API's field constraint does not establish a 25 MB Converse allowance. The inspected Converse reference contains no aggregate serialized-body limit. [AWS InvokeModel reference](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_InvokeModel.html), [AWS Converse reference](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_Converse.html).

The application passes serialized request JSON as one text block inside another JSON document. HTML quotes, backslashes, newlines, and Unicode can therefore increase body size through escaping. The coordinating agent inspected the installed Botocore REST JSON serializer: it uses `json.dumps(serialized_body).encode(...)`, whose default ASCII escaping expands non-ASCII characters. Measuring the snapshot, inbound request, or Python character count is insufficient. Measure the SDK-equivalent outbound body including the system prompt, fields, and current retry contents.

For illustration only, the coordinating agent encoded a minimal `{"html": ...}` snapshot into a minimal Converse messages wrapper. With 1,024 raw UTF-8 bytes of ASCII `a`, snapshot JSON was 1,035 bytes and the outer wrapper 1,098; with 512 Hebrew `א` characters (also 1,024 raw UTF-8 bytes), those were 1,035 and 3,146. With 1,024 quotation marks, they were 2,059 and 4,170. These are encoding demonstrations, not website samples or full production-call sizes.

There is no verified fixed bytes-per-token conversion for arbitrary HTML, CSS, inline scripts, Unicode, and embedded data. Compression of transport, if introduced, would not increase the model's text context capacity.

## What public website statistics establish

The 2025 Web Almanac reports these rounded HTML and CSS transfer-size distributions across desktop/mobile pages:

| Resource and client | P50 | P75 | P90 |
| --- | ---: | ---: | ---: |
| HTML, desktop | 35 KiB | 78 KiB | 152 KiB |
| HTML, mobile | 33 KiB | 76 KiB | 151 KiB |
| CSS, desktop | 83 KiB | 161 KiB | 274 KiB |
| CSS, mobile | 79 KiB | 156 KiB | 268 KiB |

The chapter labels these units KB; its source query divides by 1,024, so this table uses KiB. These are the chapter's figures 14.26 and 14.28, not a measured joint HTML-plus-CSS distribution. [2025 Page Weight chapter](https://almanac.httparchive.org/en/2025/page-weight), [first-party SQL](https://raw.githubusercontent.com/HTTPArchive/almanac.httparchive.org/main/sql/2025/page-weight/bytes_per_type.sql).

The query distinguishes all HTML responses (`bytesHtml`) from the main HTML document (`html_doc_kbytes`), and CSS uses `bytesCss`. HTTP Archive explains that these byte metrics measure transferred data, including compression, and that all HTML responses differ from the main document. They do not measure decoded, post-JavaScript `outerHTML` plus serialized CSSOM. [HTTP Archive metric explanation](https://discuss.httparchive.org/t/how-are-reqtotal-reqimg-bytestotal-and-bytesimg-calculated/1100).

The 2025 results primarily use the July 2025 crawl. It covers 16.2 million websites sourced from Chrome UX Report, tested from a datacenter, logged out and with an empty cache. Its methodology warns that limited page selection introduces bias. It is not a sample of arbitrary authenticated application states and interactions. [HTTP Archive methodology](https://almanac.httparchive.org/en/2025/methodology).

Consequences for this project, derived from the metric definitions and requested capture scope:

- Separate HTML and CSS P90 values cannot be added and called the combined P90. Even for the same population, two marginal 90% bounds guarantee only at least 80% fall under both, without further dependence information.
- A fixed compression multiplier cannot recover a reliable decoded percentile. Compression varies by content.
- The requested capture retains inline scripts, handlers, embedded markup/data and CSS imports/CSSOM. Excluding downloaded JavaScript files does not eliminate inline JavaScript or generated DOM size.
- No verified percentile was found for this exact complete capture format. Neither “2 MiB covers most websites” nor “4 MiB covers 95%” follows from the sources.

## Recommendation for discussion

Prefer a capacity-based admission check: preserve the agreed complete capture, build the full next model call, measure serialized transport bytes, and count model-specific input before inference. Reserve output and a declared safety margin. Repeat on corrections. Report which actual constraint failed and avoid silently truncating the captured page.

The source-backed starting numbers are **1M context**, the application's **8,192 / 2,048 output reservations**, and the provider's **20 MB transport ceiling**. A practical margin, lower upload/memory bound, cost ceiling, and latency target are product choices requiring evidence and agreement; presenting another round MB value as a researched website-coverage limit would repeat the original problem. A separate inbound size bound remains useful for resource control but must be labeled as such.

Token counting currently needs the 403 blocker resolved before this approach can be relied on. A larger static byte cap alone can improve admission but cannot prove token fit. Chunking, summarizing, dropping inline content, or selecting a subtree could reduce input, but would change the agreed complete-page behavior and need a separate design decision.

To substantiate “most websites,” define the target population and success threshold, then measure the actual extension's decoded snapshot bytes, serialized role-call bytes, per-model tokens, completeness, latency, and adaptation success on that sample. Publish sample size, selection, percentile distributions, and failures. Do not substitute a few handpicked pages for a coverage claim.

The existing service has a 30-second model timeout, a 27-second SDK read timeout, and a 240-second workflow timeout. A context-valid request can still fail these deadlines or return an unusable adaptation. Fitting in context is therefore necessary but insufficient for operational coverage. These limits are visible in [settings.py](../../services/common/settings.py) and [bedrock_client.py](../../services/common/bedrock_client.py).

Unfinished: no capture corpus or token-percentile benchmark, no successful counting probe with the existing credential, no full-size inference boundary or latency benchmark, and no implementation changes. The research supports a design discussion rather than a claim that the current capture limits are validated.
