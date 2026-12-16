import React, { useRef, useState } from "react";
import "./App.css";
import { PrimeReactProvider } from "primereact/api";
import "primereact/resources/themes/lara-light-cyan/theme.css";
import { More } from "./More";
import "primeicons/primeicons.css";
import { apiBaseUrl } from "../util/backend";
import { ProgramService } from "../generated";
import { defaultProgram } from "../util/defaultProgram";
import { defaultMetaLanguage } from "../util/defaultMetaLanguage";
import { Program as ProgramModel } from "iotix-react/dist/types/model/language.model";
import { Statement, Variable } from "iotix-react/dist/types/model/meta-language.model";
import { Button } from "primereact/button";
import {
  readableToSerializedCapabilityAndVariablesReplacer,
  serializedToReadableCapabilityAndVariablesReplacer
} from "../util/capabilityAndVariablesReplacers";
import { Toast } from "primereact/toast";
import {IotixEditor, defaultSettings} from "iotix-react";

// ANALYTICS=1 when building or starting the demo turns on PostHog tracking,
// behind the editor's consent dialog. Off by default, e.g. in the public demo.
// POSTHOG_HOST sends the events through another address, e.g. a path on the
// demo's own domain that forwards to PostHog; empty for PostHog Cloud.
const editorSettings = {
  ...defaultSettings,
  analytics: {
    enabled: process.env.REACT_APP_ANALYTICS === "1",
    apiHost: process.env.REACT_APP_POSTHOG_HOST || undefined
  }
};

function App() {
  const [program, setProgram] = useState(defaultProgram);
  const [metaLanguage, setMetaLanguage] = useState(defaultMetaLanguage);
  const [capabilities, setCapabilities] = useState([] as (Statement & {
    capabilityId: string
  })[]);
  const [variables, setVariables] = useState([] as Variable[]);
  const toast = useRef<Toast>(null);

  const replaceProgramWithSerializedCapabilitiesAndParameters = (program: ProgramModel) =>
    readableToSerializedCapabilityAndVariablesReplacer(program, capabilities, variables);

  const onProgramTrigger = (program: ProgramModel) => {
    const evaluableProgram = replaceProgramWithSerializedCapabilitiesAndParameters(program);

    ProgramService.v1RunProgram(evaluableProgram)
      .then((value) => {
        const commands = serializedToReadableCapabilityAndVariablesReplacer(value, capabilities, variables);

        toast.current?.show(commands.length ? commands.map(
          (command: { name: string, params: string }) => ({
            severity: "info",
            summary: "Triggered capabilities",
            detail: `Triggered capability ${command.name} with parameters ${JSON.stringify(command.params)}`
          })
        ) : {severity: "info", summary: "Triggered capabilities", detail: "The program triggered no capabilities."});
      })
      .catch((error) => toast.current?.show({
        severity: "error",
        summary: "Evaluation failed",
        detail: error.body?.message ?? error.message
      }));
  };

  return (
    <PrimeReactProvider>
      <Toast ref={toast} position="bottom-center"/>
      <div className="heading-content">
        <h1>
          IoTiX React
        </h1>
        <More onProgramChange={setProgram} onMetaLanguageChange={setMetaLanguage} onCapabilitiesChange={setCapabilities}
              onVariablesChange={setVariables} />
      </div>
      <IotixEditor language={metaLanguage}
                      settings={editorSettings}
                      program={program}
                      level={0}
                      onProgramChange={(changedProgram: ProgramModel) => setProgram(changedProgram)}
                      menu={apiBaseUrl ?
                        <><Button icon="pi pi-bolt" onClick={() => onProgramTrigger(program)}/></> :
                        undefined} />
    </PrimeReactProvider>
  );
}

export default App;
