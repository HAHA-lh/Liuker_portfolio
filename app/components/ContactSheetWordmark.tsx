export function ContactSheetWordmark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 1600 176"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="LIUKER"
      preserveAspectRatio="xMidYMid meet"
    >
      {/* L */}
      <path d="M0 0H58V130H226V176H0V0Z" fill="currentColor" />
      {/* I */}
      <path d="M266 0H328V176H266V0Z" fill="currentColor" />
      {/* U (wide architectural bowl) */}
      <path
        d="M372 0H432V104C432 124 448 134 480 134H580C612 134 628 124 628 104V0H688V110C688 156 648 176 584 176H476C412 176 372 156 372 110V0Z"
        fill="currentColor"
      />
      {/* K (wide kinetic chevron) */}
      <path
        d="M736 0H796V74L936 0H1022L872 82L1030 176H944L824 102L796 118V176H736V0Z"
        fill="currentColor"
      />
      {/* E */}
      <path
        d="M1066 0H1296V42H1124V68H1268V108H1124V134H1296V176H1066V0Z"
        fill="currentColor"
      />
      {/* R (wide industrial loop + angled leg) */}
      <path
        d="M1338 0H1524C1572 0 1600 22 1600 58C1600 84 1582 103 1548 111L1600 176H1526L1480 116H1396V176H1338V0ZM1396 40V78H1512C1532 78 1542 70 1542 59C1542 47 1532 40 1512 40H1396Z"
        fill="currentColor"
      />
    </svg>
  );
}
