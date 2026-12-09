import { i as MuseVM, n as DeviceCredentials, r as MuseAccount, t as AccountOptions } from "./api-92d55161.mjs";
interface ChatEvent {
  type: 'event';
  event: string;
  seq?: number;
  payload: Record<string, unknown>;
  /** Original event, including additional server fields. */
  raw: Record<string, unknown>;
}
interface Reply {
  readonly type: 'reply';
  readonly messageId: string;
  /** Best current text, replaced by the final text when available. */
  readonly text: string;
  readonly streamed: string;
  readonly done: boolean;
  /** Proven to answer this request, or received in its exclusively owned chat. */
  readonly bound: boolean;
}
interface AgentStatus {
  readonly type: 'agent-status';
  readonly activityCode?: string;
  readonly activityText?: string;
}
interface TaskFinished {
  readonly type: 'task-finished';
}
type TurnEvent = Reply | AgentStatus | TaskFinished;
interface TurnOptions {
  sessionId?: string;
  /** Only set for an existing side chat used exclusively by this caller. */
  ownsChat?: boolean;
  replayScope?: ReplayScope;
}
/** Bounded replay history. Share across sequential turns in an exclusively owned side chat. */
export declare class ReplayScope {
  private readonly limit;
  private readonly ids;
  constructor(limit?: number);
  has(id: string): boolean;
  retire(ids: Iterable<string>): void;
  retireRequest(ack: ChatAcknowledgement): void;
  observeIdle(event: ChatEvent, sessionId: string): void;
}
/** Extract only assistant text from a structured transcript. */
export declare function transcriptText(value: unknown, messageId?: string): string;
/**
 * Tracks one request. Create before sending, feed subscription events, then acknowledge.
 * Times use performance.now() milliseconds. A message's done flag does not end a turn.
 */
export declare class MuseTurn {
  private readonly options;
  private session?;
  private acked;
  private active;
  private finished;
  private activity?;
  private last;
  private userIds;
  private readonly messages;
  private pending;
  private pendingBytes;
  private readonly observed;
  private readonly runningTasks;
  private readonly ignored;
  constructor(options?: TurnOptions);
  get sessionId(): string | undefined;
  get acknowledged(): boolean;
  get busy(): boolean;
  get taskFinished(): boolean;
  get activityCode(): string | undefined;
  get lastActivity(): number;
  /** Snapshot; mutating the returned map cannot change this turn. */
  get replies(): ReadonlyMap<string, Reply>;
  acknowledge(ack: ChatAcknowledgement): TurnEvent[];
  feed(event: ChatEvent): TurnEvent[];
  private status;
  private message;
  /** Earliest possible completion check, in milliseconds; Infinity means more events are needed. */
  completionDelay(now?: number): number;
  complete(now?: number): boolean;
  retire(): void;
}
interface ChatOptions extends TurnOptions, SendOptions {
  /** Overall deadline, including acknowledgement and reply. Default: 120 seconds. */
  timeoutMs?: number;
}
interface ImageAttachment {
  /** Raw image bytes (Buffer is also accepted), not base64 or a URL. */
  data: Uint8Array;
  /** The image's media type, e.g. image/jpeg or image/png. */
  mimeType: string;
  filename: string;
}
/** A File supplies its own name, media type and bytes. */
type ImageInput = ImageAttachment | File;
interface MessageOptions {
  /** Images sent together with the text in a single Muse turn. */
  images?: readonly ImageInput[];
  sessionId?: string;
}
interface ChatAcknowledgement {
  messageId: string;
  replyToMessageId?: string;
  raw: Record<string, unknown>;
}
interface ConnectOptions extends AccountOptions {
  vmId?: string;
}
interface SendOptions extends MessageOptions {
  signal?: AbortSignal;
}
interface SubscribeOptions {
  sessionId?: string;
  signal?: AbortSignal;
}
/** A chat connection to a Muse VM. No local shell commands are registered. */
export declare class MuseClient {
  private readonly connection;
  readonly vm: Omit<MuseVM, 'authToken'>;
  private readonly replayScope;
  private readonly ownedChats;
  private constructor();
  static connect(options: ConnectOptions): Promise<MuseClient>;
  sendMessage(message: string, options?: SendOptions): Promise<ChatAcknowledgement>;
  /** Follow one request through its replies. Side chats must already exist.
   * Only bound replies are yielded; ownsChat allows parentless replies in an exclusive side chat.
   */
  chat(message: string, options?: ChatOptions): AsyncGenerator<TurnEvent>;
  /** Opens the subscription before resolving; call this before sendMessage().
   * Events may include activity from other clients. This is not a per-turn stream.
   */
  subscribe(options?: SubscribeOptions): Promise<AsyncIterable<ChatEvent> & {
    close(): void;
  }>;
  close(): void;
  [Symbol.dispose](): void;
}
export declare class MuseError extends Error {
  name: string;
}
export declare class MuseHttpError extends MuseError {
  readonly status: number;
  readonly endpoint: string;
  name: string;
  constructor(status: number, endpoint: string);
}
export declare class MuseProtocolError extends MuseError {
  name: string;
}
export { type AccountOptions, type AgentStatus, type ChatAcknowledgement, type ChatEvent, type ChatOptions, type ConnectOptions, type DeviceCredentials, type ImageAttachment, type ImageInput, MuseAccount, type MuseVM, type Reply, type SendOptions, type SubscribeOptions, type TaskFinished, type TurnEvent, type TurnOptions };