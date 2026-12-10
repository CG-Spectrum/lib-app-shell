/** @jsxRuntime automatic */
import type { ReactNode } from "react";
import { Status, type StatusTone } from "./Status";
import { DEFAULT_K, gradeFilter, isSuspectK } from "./portrait-grade";

// A person, a partner, a room — anything compared against its peers in a grid.
//
// 🔴 FIXED SLOT ORDER, SO CARDS COMPARE. Image, name, one line of role or
// studio, meta, status, notice. Always those, always that order. A card that
// reorders its own slots stops being comparable with the one beside it, which
// is the only reason to lay them out in a grid at all.
//
// ⛔ NO PILL ROWS, NO AWARD ICONS. Role and studio are TEXT. A row of pills
// turns six comparable cards into six differently-shaped blocks, and the
// awards are the least load-bearing thing on a hiring card.
//
// ⚖️ PORTRAITS TAKE THE MONO GRADE, and an unmeasured one says so. See
// portrait-grade.ts for the two production failures this chain has already
// caused: it has no highlight protection, and k is only as good as the lit-skin
// box it was measured from.
//
// ⚖️ IMAGE KINDS (v3.14). The grade is for MENTOR HEADSHOTS ONLY (MP.07), so
// the image well has three kinds:
//   portrait  the default and the pre-3.14 behaviour: mono grade, cover, 4:5
//   work      student work or an ad creative: FULL COLOUR, contain, no grade,
//             no crop, no scrim (W.01, C.04), and "Art · Name" every time it
//             appears (W.04). A work image with no credit is flagged on the
//             card, the same way an unmeasured portrait is.
//   document  a document thumbnail: A4 aspect, contain, no grade.
//   person    (v3.16) a photo of a student or another person who is not a
//             mentor: SQUARE crop, cover, NO grade (the mono grade is for
//             mentor headshots only, MP.07) and no credit. Alt text is
//             required, because nothing on the card says who is pictured or
//             what the photo shows; the card flags it when it is missing.
//   video     (v3.24) a video still, e.g. a YouTube thumbnail: 16:9, cover
//             (YouTube's hqdefault is 4:3 with the frame letterboxed, so cover
//             crops the bars), FULL COLOUR, no grade, no scrim, no play-button
//             overlay. Alt defaults to "": the title beside it names the video.
//             `imageHref` links the still to the video, kept out of the tab
//             order so there is one link per record.

export type RecordImageKind = "portrait" | "work" | "document" | "person" | "video";

export interface RecordCardProps {
  /** Portrait, work or document image. Only a portrait is graded. */
  image?: string;
  /** What the image is. Default "portrait" (the mentor mono grade). */
  imageKind?: RecordImageKind;
  /**
   * The artist, for `imageKind="work"`: rendered "Art · Name". Required by the
   * standard for student work; the card flags its absence. From the verified
   * record, never typed into a screen (MP.08).
   */
  credit?: string;
  /**
   * Alt text. Defaults to "" for a portrait (the name is beside it) and "Art
   * by <credit>" for work. ⛔ REQUIRED for `imageKind="person"`: the card
   * flags "Alt text missing" without it.
   */
  imageAlt?: string;
  /**
   * Where the image links, for `imageKind="video"` (v3.24): the video itself.
   * The link is hidden from the tab order and assistive tech, so the title
   * stays the record's one link.
   */
  imageHref?: string;
  /** Per-record exposure. Omit when unmeasured — the card will flag it. */
  ev?: number;
  /** object-position, for a portrait that is not centred. */
  objectPosition?: string;
  name: ReactNode;
  /** ONE line. Role, or studio, or "Rogue One, Strange Magic · ILM". Text. */
  role?: ReactNode;
  /** Secondary facts, in mono caps. Kept short — this is not a biography. */
  meta?: ReactNode;
  status?: { tone: StatusTone; label: ReactNode };
  /** One notice, at most. A list of flags goes inside it. */
  notice?: ReactNode;
  /**
   * Body, after the fixed slots: a short definition list, a quote preview, a
   * Details disclosure. Not a place to reorder the slots above.
   */
  children?: ReactNode;
  /** Card actions, pinned to the foot so they align across a grid row. Buttons or links. */
  actions?: ReactNode;
  /** A closed record dims as a whole (.55), never strike-through on every field. */
  closed?: boolean;
  /**
   * This card is the open or selected record (v3.20), e.g. the one shown in
   * a drawer. A 2px green inset frame plus `aria-current`, so the state does
   * not ride on colour alone for assistive tech; pair it with a visible
   * "Open" word in `status` or `meta` where sighted readers need it too.
   */
  selected?: boolean;
  className?: string;
}

export function RecordCard({
  image,
  imageKind = "portrait",
  credit,
  imageAlt,
  imageHref,
  ev,
  objectPosition,
  name,
  role,
  meta,
  status,
  notice,
  children,
  actions,
  closed = false,
  selected = false,
  className = "",
}: RecordCardProps) {
  const k = ev ?? DEFAULT_K;
  const unmeasured = ev === undefined;
  const suspect = isSuspectK(k);

  return (
    <article
      className={`flex min-w-0 flex-col border border-border bg-surface ${closed ? "opacity-55 " : ""}${selected ? "outline outline-2 -outline-offset-2 outline-accent " : ""}${className}`}
      data-closed={closed || undefined}
      data-selected={selected || undefined}
      aria-current={selected ? "true" : undefined}
    >
      {image && imageKind === "person" && <PersonImage image={image} alt={imageAlt} objectPosition={objectPosition} />}
      {image && imageKind === "video" && <VideoStill image={image} alt={imageAlt} href={imageHref} objectPosition={objectPosition} />}
      {image && (imageKind === "work" || imageKind === "document") && (
        <UngradedImage image={image} kind={imageKind} credit={credit} alt={imageAlt} />
      )}
      {image && imageKind === "portrait" && (
        <div className="relative aspect-[4/5] w-full max-w-full overflow-hidden bg-surface-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- the package
              cannot depend on an app's image loader config. */}
          <img
            src={image}
            alt=""
            className="h-full w-full object-cover"
            style={{ filter: gradeFilter(k), objectPosition }}
          />
          {(unmeasured || suspect) && (
            <span
              className="absolute bottom-0 left-0 bg-bg/80 px-1 font-mono text-[10px] uppercase tracking-[0.14em] text-warn"
              title={
                suspect
                  ? `Exposure ${k} is high enough to suggest the skin median was measured from a box including hair or shadow. Check skin p99 < 235 before this ships.`
                  : "Exposure not measured: rendering at k = 1.0. Measure lit skin (forehead and cheek) to grade this frame."
              }
            >
              {suspect ? "EV suspect" : "EV unmeasured"}
            </span>
          )}
        </div>
      )}

      <div className="flex min-w-0 flex-col gap-2 p-[var(--density-panel-pad)]">
        {/* v3.24: on a video card the name (an ExternalLink to the video) wraps.
            The link is nowrap for inline use, which ran long titles off the
            card. Video cards only, so every existing render is unchanged. */}
        <h4 className={`m-0 min-w-0 font-[family-name:var(--brand-display)] text-[22px] leading-none tracking-[-0.02em] text-text${imageKind === "video" ? " [overflow-wrap:anywhere] [&_[data-external]]:items-baseline [&_[data-external]]:whitespace-normal" : ""}`}>
          {name}
        </h4>

        {/* One line, text, never a pill. */}
        {role && <p className="m-0 min-w-0 text-[length:var(--density-body)] text-text-2">{role}</p>}

        {meta && (
          <p className="m-0 min-w-0 font-mono text-[10px] uppercase tracking-[0.14em] text-text-3">
            {meta}
          </p>
        )}

        {status && <Status tone={status.tone}>{status.label}</Status>}

        {notice && (
          <p className="m-0 min-w-0 border-l-[3px] border-l-warn pl-2 text-[13px] text-text-2">
            {notice}
          </p>
        )}

        {children !== undefined && children !== null && children !== false && (
          <div className="min-w-0 text-[length:var(--density-body)] text-text-2">{children}</div>
        )}
      </div>

      {actions && (
        <div className="mt-auto flex min-w-0 flex-wrap gap-2 px-[var(--density-panel-pad)] pb-[var(--density-panel-pad)]">
          {actions}
        </div>
      )}
    </article>
  );
}

/**
 * A person who is not a mentor: a student, a staff member, a speaker. Square,
 * cropped to fill, in its own colour: no grade (MP.07), no tint, no scrim.
 */
function PersonImage({ image, alt, objectPosition }: { image: string; alt?: string; objectPosition?: string }) {
  const missingAlt = !alt?.trim();
  return (
    <figure className="m-0 min-w-0">
      <div className="aspect-square w-full max-w-full overflow-hidden bg-surface-3" data-image-kind="person">
        {/* eslint-disable-next-line @next/next/no-img-element -- the package
            cannot depend on an app's image loader config. */}
        <img src={image} alt={alt?.trim() ?? ""} className="h-full w-full object-cover" style={{ objectPosition }} />
      </div>
      {missingAlt && (
        // Below the image, never over it: nothing grazes or overlaps a photo.
        <figcaption
          className="px-[var(--density-panel-pad)] pt-2"
          title="A person's photo needs alt text: who is pictured, and what the photo shows. Pass imageAlt."
        >
          <Status tone="warning">Alt text missing</Status>
        </figcaption>
      )}
    </figure>
  );
}

/**
 * A video still (v3.24): 16:9, cropped to fill, full colour. No grade, no
 * scrim, no play overlay. Linked to the video when `href` is given, out of the
 * tab order and hidden from assistive tech, because the title is the link.
 */
function VideoStill({ image, alt, href, objectPosition }: { image: string; alt?: string; href?: string; objectPosition?: string }) {
  const img = (
    // eslint-disable-next-line @next/next/no-img-element -- the package cannot depend on an app's image loader config.
    <img src={image} alt={alt?.trim() ?? ""} loading="lazy" className="h-full w-full object-cover" style={{ objectPosition }} />
  );
  return (
    <div className="aspect-video w-full max-w-full overflow-hidden bg-surface-3" data-image-kind="video">
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden className="block h-full w-full">
          {img}
        </a>
      ) : (
        img
      )}
    </div>
  );
}

/**
 * Student work, a creative or a document: whole and in full colour. No grade,
 * no tint, no scrim, no crop-to-fill, no hover overlay (W.01, C.04). Contained
 * on the recessed well, so an unknown aspect never crops.
 */
function UngradedImage({
  image,
  kind,
  credit,
  alt,
}: {
  image: string;
  kind: "work" | "document";
  credit?: string;
  alt?: string;
}) {
  const missingCredit = kind === "work" && !credit?.trim();
  return (
    <figure className="m-0 min-w-0">
      <div
        className={[
          "w-full max-w-full overflow-hidden bg-surface-3",
          kind === "work" ? "aspect-[16/9]" : "aspect-[1/1.414] max-h-[220px]",
        ].join(" ")}
        data-image-kind={kind}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- the package
            cannot depend on an app's image loader config. */}
        <img
          src={image}
          alt={alt ?? (kind === "work" && credit ? `Art by ${credit}` : "")}
          className="h-full w-full object-contain"
        />
      </div>
      {kind === "work" && (
        // "Art · Name" every time the work appears (W.04). Mono, but NOT caps:
        // a name in caps is the imported-text mistake the breadcrumb rule names.
        <figcaption className="px-[var(--density-panel-pad)] pt-2 font-mono text-[10px] tracking-[0.06em] text-text-3">
          {missingCredit ? (
            <span title="Student work carries Art · Name every time it appears. Pass credit from the verified record.">
              <Status tone="warning">Credit missing</Status>
            </span>
          ) : (
            <>Art · {credit}</>
          )}
        </figcaption>
      )}
    </figure>
  );
}

// Cards in a hairline grid. Same no-gap rule as PanelGrid: the shared 1px
// border is the separator, and fixed slot order is what makes a row of these
// readable as a comparison rather than a collage.
//
// v3.16: `columns={6}` for a dense grid of small cards (people, thumbnails),
// and `columns="auto"`, which fits as many 220px-minimum columns as the width
// allows and stretches them to fill, for a grid whose container width the
// page does not know.
export function RecordGrid({
  columns = 4,
  children,
  className = "",
}: {
  columns?: 2 | 3 | 4 | 6 | "auto";
  children?: ReactNode;
  className?: string;
}) {
  // Written out rather than interpolated: Tailwind scans source text.
  const cols = {
    2: "grid-cols-1 sm:grid-cols-2",
    3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
    6: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6",
    auto: "[grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]",
  }[columns];
  return <div className={`grid ${cols} [&>*]:-mb-px [&>*]:-mr-px ${className}`}>{children}</div>;
}
