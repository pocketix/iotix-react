import "./Statement.css";
import "./Validation.css";
import { ReactNode, useState } from "react";
import {Button} from "primereact/button";
import {preventDefaults} from "../util/preventDefaults";
import { Problem, severityOf } from "../util/violations";

const Statement = (props: {
  error: string;
  icon: string;
  fontWeight?: string;
  title: string;
  isOpen?: boolean;
  bodyPadding?: string;
  backgroundColor?: string;
  color: string;
  header: ReactNode;
  body: ReactNode;
  onUp: CallableFunction;
  onDown: CallableFunction;
  onRemove: CallableFunction;
  onOpen?: CallableFunction;
  /** Validation messages, shown under the header. */
  problems?: Problem[];
  /** The statement's path in the program, e.g. `block[0].block[1]`. */
  path?: string;
}) => {
	const [isOpen, setIsOpen] = useState(props.isOpen ?? true);
	const problems = props.problems ?? [];
	// A red marker for an error (`error` set, or any problem that is not just
	// unfinished), an amber one for blocks that only are not finished yet.
	const severity = props.error ? "error" : severityOf(problems);
	const tooltip = props.error || problems.map(problem => problem.text).join("\n");

	const toggleAccordion = () => {
		setIsOpen(!isOpen);

    if (props.onOpen)
      props.onOpen(!isOpen);
	};

	const up = (e: {preventDefault: () => void; stopPropagation: () => void}) => {
		preventDefaults(e);
		props.onUp();
	};

	const down = (e: {
    preventDefault: () => void;
    stopPropagation: () => void;
  }) => {
		preventDefaults(e);
		props.onDown();
	};

	const remove = (e: {
    preventDefault: () => void;
    stopPropagation: () => void;
  }) => {
		preventDefaults(e);
		props.onRemove();
	};

	return (
		<div className={`accordion ${severity ? `validation-${severity}` : ""}`} title={tooltip ?? ""} data-path={props.path}>
			<div
				className={`accordion-header ${severity ?? ""}`}
				onClick={toggleAccordion}
			>
				<div className="accordion-header-left">
					<i className={`accordion-icon pi ${props.icon}`}></i>
					<span
						className="accordion-title"
						style={{fontWeight: props.fontWeight}}
					>
						{props.title}
					</span>
					<div className="accordion-header-content">{props.header}</div>
        </div>
					<div className="accordion-header-right p-buttonset">
						<Button
							className="accordion-button"
							icon="pi pi-sort-up"
							onClick={up}
							style={{
								backgroundColor: props.backgroundColor,
								borderColor: props.color,
								color: props.color,
							}}
						></Button>
						<Button
							className="accordion-button"
							icon="pi pi-sort-down"
							onClick={down}
							style={{
								backgroundColor: props.backgroundColor,
								borderColor: props.color,
								color: props.color,
							}}
						></Button>
						<Button
							className="accordion-button"
							icon="pi pi-times"
							onClick={remove}
							style={{
								backgroundColor: props.backgroundColor,
								borderColor: props.color,
								color: props.color,
							}}
						></Button>
						<span
							className={`accordion-open-icon ${isOpen ? "open" : "closed"}`}
						></span>
					</div>
			</div>

			{problems.length ?
				<div className="validation-messages">
					{problems.map((problem, index) =>
						<div key={index} className={`validation-message ${problem.incomplete ? "incomplete" : "error"}`} data-rule={problem.rule}>
							<i className={`pi ${problem.incomplete ? "pi-info-circle" : "pi-exclamation-triangle"}`}></i>
							<span>{problem.text}</span>
						</div>)}
				</div> : <></>}

			<div
				className={`accordion-body ${isOpen ? "open" : "closed"}`}
				style={{
					paddingLeft: `${props.bodyPadding ?? 20}px`,
					backgroundColor: `${props.backgroundColor}`,
				}}
			>
				{props.body}
			</div>
		</div>
	);
};

export {Statement};
