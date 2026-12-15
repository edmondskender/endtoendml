const linkClass = "underline underline-offset-4 hover:decoration-2"

export function Credits() {
  return (
    <p className="text-sm">
      Trainiert mit einer{" "}
      <a
        className={linkClass}
        href="https://huggingface.co/datasets/cj-mills/hagrid-sample-30k-384p"
      >
        Stichprobe
      </a>{" "}
      des Datensatzes{" "}
      <a className={linkClass} href="https://github.com/hukenovs/hagrid">
        HaGRID
      </a>{" "}
      (
      <a
        className={linkClass}
        href="https://creativecommons.org/licenses/by-sa/4.0/deed.de"
      >
        CC BY-SA 4.0
      </a>
      ).
    </p>
  )
}
