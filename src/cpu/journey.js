import {assemble, liLines} from './isa.js';
import {Machine} from './core.js';
import {Checker} from './reference.js';

// A teaching microprogram shared by the CPU and whole-system chapters.
export function traceAdd(a,b) {
  const source = [...liLines('x1',a),...liLines('x2',b),'ADD x3, x1, x2'].join('\n');
  const image = assemble(source);
  const machine = new Machine(image);
  const checker = new Checker(image);
  const trace = [];
  while (!machine.done && machine.cycle < 32) {
    const frame = machine.tick();
    trace.push(frame);
    checker.observe(frame,machine);
  }
  const result = machine.registers[3];
  return {
    source,program:image.program,add:image.program.at(-1),
    result,signed:result | 0,cycles:machine.cycle,trace,
    registers:Array.from(machine.registers),
    verified:checker.verified && !machine.trap && result === ((a+b) >>> 0)
  };
}

