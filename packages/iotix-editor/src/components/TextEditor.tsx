import {Program} from "../model/language.model";
import { useEffect, useRef, useState } from "react";
import {InputTextarea} from "primereact/inputtextarea";
import "./TextEditor.css"
import "./Validation.css";
import { captureAnalyticsEvent } from "../util/analytics";

const TextEditor = (props: {
	program: Program,
	onProgramChange: CallableFunction,
	/** Called with the JSON error's message while the text is invalid, and null once it is valid again. */
	onErrorChange?: (error: string | null) => void
}) => {
  const convertProgramToEditorContent = (program: Program) => JSON.stringify(program.block, null, 2);

	const [editorContent, setEditorContent] = useState(convertProgramToEditorContent(props.program));
	const [syntaxError, setSyntaxError] = useState(null as string | null);
	const onErrorChange = useRef(props.onErrorChange);
	onErrorChange.current = props.onErrorChange;
	const [timer, setTimer] = useState(undefined as NodeJS.Timeout | undefined);
	const [changed, setChanged] = useState(false);
	// True while a keystroke's debounce hasn't committed yet - guards the
	// resync effect below from clobbering in-progress typed-but-uncommitted
	// text with an unrelated incoming props.program change (e.g. a visual
	// editor edit landing while the user is still mid-typing).
	const hasPendingEdit = useRef(false);

  useEffect(() => {
    if (hasPendingEdit.current) {
      return;
    }

    setEditorContent(convertProgramToEditorContent(props.program))
    setSyntaxError(null);
  }, [props.program]);

  useEffect(() => {
    onErrorChange.current?.(syntaxError);
  }, [syntaxError]);

  // A hidden text editor has no error to show.
  useEffect(() => () => onErrorChange.current?.(null), []);

  useEffect(() => {
    return () => {
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [timer]);

	const timerHandler = (blockAsString: string) => {
		try {
			const block = JSON.parse(blockAsString);

			if (!Array.isArray(block)) {
				setSyntaxError("Expected a JSON array of statements");
				return;
			}

			setSyntaxError(null);

			setEditorContent(blockAsString);
			props.onProgramChange({
				...props.program,
				block
			});
		} catch (e) {
			setSyntaxError(e instanceof Error ? e.message : String(e));
		}
		finally {
			setTimer(undefined);
			hasPendingEdit.current = false;
		}
	}

	const onProgramChange = (change: string) => {
		setEditorContent(change);
		setChanged(true);
		hasPendingEdit.current = true;

		if (timer)
			clearTimeout(timer);

		setTimer(setTimeout(() => timerHandler(change), 1000));
	}

	const onTextOutputChange = () => {
		if (changed) {
			captureAnalyticsEvent('edited_program_in_text_editor', {
				timestamp: new Date().toISOString(),
				vpl_version: 'vpl_old'
			});

			setChanged(false);
		}
	}

	return (
		<div className="text-editor-content">
			<InputTextarea className={`text-area ${syntaxError ? "error" : ""}`}
				value={editorContent}
				onChange={(e) => onProgramChange(e.target.value)}
				onBlur={onTextOutputChange}
			/>
			{syntaxError ?
				<div className="validation-message error text-editor-error">
					<i className="pi pi-exclamation-triangle"></i>
					<span>{syntaxError}</span>
				</div> : <></>}
		</div>
	)

}

export {TextEditor};
