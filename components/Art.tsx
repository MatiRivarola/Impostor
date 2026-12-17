import React from 'react';
import type { Rules } from '../services/localGame';

// Original mascot, drawn in layers so the eyes can blink independently.
export function Mascot() {
  return (
    <svg aria-hidden="true" className="mascot" viewBox="0 0 200 175" fill="none">
      <g stroke="#0c081a" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
        <path
          fill="#6932c6"
          d="M20 146Q41 139 39 90C38 46 64 15 106 14Q135 15 155 5L144 28Q165 44 165 80Q163 120 184 141L157 137L159 154Q144 153 130 146Q113 160 83 164L86 151Q63 156 45 151L46 143Z"
        />
        <path
          fill="#a270ff"
          stroke="none"
          d="M30 141Q44 124 42 88C41 48 65 18 107 17Q136 18 149 11L136 30Q160 49 157 83Q155 115 169 132L145 122Q128 146 74 144L79 132L53 145L58 130Z"
        />
        <path stroke="#d7bdff" strokeWidth="6" d="M59 55Q73 29 104 28M51 72l2-5" />
        <path
          fill="#170e2b"
          d="M62 86C63 62 79 47 111 44Q154 39 158 77C164 123 131 135 97 124Q59 115 62 86Z"
        />
        <g className="blink" stroke="none" fill="#ceff52">
          <path d="M73 65Q86 76 108 80Q104 97 85 89Q73 83 73 65M121 78Q141 68 150 55Q153 76 142 84Q128 94 121 78" />
        </g>
        <path fill="#fff9ef" strokeWidth="2" d="M83 97Q110 110 142 93Q119 134 83 97Z" />
        <path strokeWidth="2" d="m96 101 1 6m30-7-1 8" />
        <path
          fill="#6631c6"
          d="M52 117C39 107 32 110 29 120L17 135Q7 151 23 151Q23 161 35 157Q45 165 50 154L60 136Q64 121 52 117Z"
        />
        <path
          fill="#b68cff"
          stroke="none"
          d="M21 133Q36 104 51 121Q57 126 52 136L44 150Q37 155 35 149L40 138Q28 154 25 145L29 134Q15 149 21 133Z"
        />
        <path
          fill="#7133d2"
          d="M102 155Q88 150 90 139L87 132Q85 124 94 122Q92 113 105 112L103 93Q101 81 112 80Q121 79 123 93L127 112Q142 107 145 122Q149 138 135 157L139 166L103 169Z"
        />
        <path
          fill="#ad80ff"
          stroke="none"
          d="M97 146Q89 137 96 135Q85 125 99 123Q91 114 110 115L106 93Q106 82 114 84L120 117Q136 110 138 119Q144 139 122 150L114 157Z"
        />
        <path strokeWidth="3.5" d="m94 122 13-1q10 2 5 10M92 134l14-2q10 1 5 10l-11 2m27-32q-9 4-9 15" />
        <path stroke="#e0caff" strokeWidth="3" d="m110 95 1 8" />
      </g>
      <g fill="#c9fa54">
        <path d="M26 48l-18-5 11-8-9-14 29 15-12 6 8 12Z" />
        <path d="M176 36q2 13 12 14-10 3-12 15-2-12-12-15 10-2 12-14" />
        <path d="M33 65q1 8 8 10-7 1-8 9-1-8-9-9 8-2 9-10" />
      </g>
    </svg>
  );
}

export function Logo() {
  return (
    <h1 className="logo">
      <Mascot />
      <span className="wordmark">IMPOSTOR</span>
      <span className="edition">Edición Córdoba</span>
    </h1>
  );
}

export function ModeArt({ mode }: { mode: Rules['mode'] | 'sing' | 'impostor' }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 56"
      width="56"
      height="50"
      stroke="#100c1d"
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {mode === 'sing' ? (
        <g>
          <path d="M14 47Q12 54 24 53H44" fill="none" />
          <path fill="#aa82ff" d="M8 43L31 15L46 29L16 50Z" />
          <circle cx="42" cy="17" r="15" fill="#ff89bb" />
          <path d="M30 7L52 29M21 34L26 38" />
          <path d="M41 7Q50 8 51 16" stroke="#ffe2ed" fill="none" />
          <g className="mic-note">
            <path d="M11 19V6L20 4" stroke="#cdfd64" fill="none" />
            <ellipse cx="8" cy="19" rx="5" ry="4" stroke="none" fill="#cdfd64" />
          </g>
        </g>
      ) : mode === 'classic' ? (
        <g transform="rotate(-8 32 28)">
          <path fill="#a57cff" d="M7 51L4 35L24 38L31 52L43 37L60 35L56 51Z" />
          <path fill="#100c1d" d="M15 26H49L45 43L32 52L18 42Z" />
          <path fill="#caff54" stroke="none" d="M17 31L29 35Q21 43 17 31M35 35L47 31Q42 43 35 35" />
          <path fill="#a87bff" d="M4 24L14 19L21 5L32 9L44 5L50 19L60 24Q30 34 4 24Z" />
          <path fill="#372053" d="M14 19Q30 23 50 19L48 15Q31 19 16 15Z" />
        </g>
      ) : mode === 'chaos' ? (
        <g transform="rotate(10 32 28)">
          <path
            fill="#ffad32"
            d="M7 47L14 36L3 29L15 26L9 14L23 22L26 8L33 18L45 4L43 18L61 15L51 28L61 35L49 37L53 51L39 43L30 54L23 43Z"
          />
          <path fill="#ff7248" d="M14 32Q14 19 29 21L46 23Q57 24 49 39Q43 51 32 39Q20 49 14 32Z" />
          <path fill="#ffefbb" stroke="none" d="M20 26L29 32Q21 37 20 26M36 32L46 27Q43 38 36 32" />
        </g>
      ) : (
        <g transform="rotate(8 32 28)">
          <path
            fill="#fb577b"
            d="M11 29Q4 20 7 4L19 13Q32 6 45 13L57 4Q58 21 53 29Q57 41 45 42L43 51H21L19 42Q7 41 11 29Z"
          />
          <path fill="#150e26" d="M16 24L28 30Q18 40 16 24M36 30L48 24Q46 40 36 30M30 39L32 36L34 39Z" />
          <path d="M28 51V46M36 51V46M19 18L23 16" />
        </g>
      )}
    </svg>
  );
}

const colors = ['#ad87ff', '#65dbf7', '#ff947a', '#fbd258', '#77efab', '#ef86d9', '#8aabff', '#c7f769'];
export function Face({ number, singing = false }: { number: number; singing?: boolean }) {
  const style = number % 8;
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="face" fill={colors[style]}>
      <g stroke="#110e20" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
        {style === 1 || style === 6 ? (
          <path d="M4 34Q1 17 16 14L20 14L16 8Q10 6 14 3Q21 1 20 7L24 13Q43 12 44 30Q46 44 25 44Q5 45 4 34Z" />
        ) : style === 2 || style === 4 ? (
          <path d="M5 26Q0 21 6 5L16 13Q26 10 32 13L42 5Q47 19 43 26Q46 44 25 44Q2 44 5 26Z" />
        ) : style === 3 || style === 5 ? (
          <path d="M5 32Q4 22 10 15Q7 4 20 10Q29-2 32 11Q45 6 40 19Q53 46 23 44Q3 44 5 32Z" />
        ) : (
          <path d="M4 40Q6 35 6 25Q6 6 24 6Q42 6 42 26Q42 35 45 41L34 39Q25 48 15 39Z" />
        )}
        <path d="M8 32Q23 45 41 31Q39 42 25 42Q10 42 8 32" fill="#271047" opacity=".18" stroke="none" />
        <path d="M12 21Q13 18 16 17" stroke="#fff" opacity=".65" />
        {style === 3 || style === 6 ? (
          <path fill="#171324" d="M9 23H39Q40 35 28 30L24 25L21 30Q10 36 9 23Z" />
        ) : style === 1 || style === 5 ? (
          <g fill="#fff">
            <circle cx="24" cy="26" r="10" />
            <circle cx="26" cy="25" r="4" fill="#100c20" />
            <circle cx="28" cy="23" r="1.6" stroke="none" />
          </g>
        ) : (
          <g fill="#150f25" stroke="none">
            <ellipse cx="17" cy="26" rx="2.5" ry="4" />
            <ellipse cx="31" cy="26" rx="2.5" ry="4" />
          </g>
        )}
        {singing ? (
          <g className="singing-mouth" strokeWidth="1.2">
            <ellipse
              cx="24"
              cy={style === 1 || style === 5 ? 39 : 34}
              rx="4.5"
              ry={style === 1 || style === 5 ? 2.6 : 4.8}
              fill="#180d28"
            />
            <ellipse
              cx="24"
              cy={style === 1 || style === 5 ? 40 : 36}
              rx="2.7"
              ry="1.5"
              fill="#ff83aa"
              stroke="none"
            />
          </g>
        ) : style === 2 ? (
          <path d="M13 20L20 22M35 20L28 22M20 33L28 33" strokeWidth="2.8" />
        ) : style === 1 || style === 5 ? null : (
          <path d="M20 32Q24 37 28 32" fill="none" />
        )}
      </g>
    </svg>
  );
}
