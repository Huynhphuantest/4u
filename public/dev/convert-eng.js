
import * as fs from "node:fs";
import * as readline from "node:readline/promises";
import { stdin, stdout } from "node:process";

const yellow = text => `\x1b[33m${text}\x1b[0m`;
const red = text => `\x1b[31m${text}\x1b[0m`;
const green = text => `\x1b[32m${text}\x1b[0m`;

function formatInput(input) {
    return input
        .replace(/\r\n?/g, "\n")
        .replace(/[\u200B-\u200D\uFEFF]/g, "")
        .replace(/\u00A0/g, " ")
        .trim();
}

function parseHeading(block) {
    const heading = block.match(
        /^\s*(\d+)\.\s*/
    );

    if (!heading) return null;

    return {
        id: Number(heading[1]),
        content: block.slice(heading[0].length)
    };
}

function parseOptions(content, id) {
    const regex = /(?<=^|\s)([A-D])[.)]\s*/gm;
    const matches = [...content.matchAll(regex)];

    if (matches.length !== 4) {
        throw new Error(
            `Question ${id}: Expected 4 options, found ${matches.length}.`
        );
    }

    const question = content.slice(0, matches[0].index).trim();

    const options = matches.map((match, i) => {
        const start = match.index + match[0].length;
        const end = matches[i + 1]?.index ?? content.length;

        return {
            label: match[1],
            text: content.slice(start, end).trim()
        };
    });

    return { question, options };
}
function removeMarkers(input) {
    return input.replace(
        /^\s*\[\s*Marker\s*:[\s\S]*?^\s*\]\s*$/gim,
        ""
    );
}
function parseExam(input) {
    const lines = input.split("\n");
    const questions = [];

    let current = null;

    for (const line of lines) {
        const heading = line.match(/^\s*(\d+)\.\s*(.*)$/);

        if (heading) {
            if (current) questions.push(current);

            current = {
                id: Number(heading[1]),
                content: heading[2]
            };

            continue;
        }

        if (current) {
            current.content += "\n" + line;
        }
    }

    if (current) questions.push(current);

    return questions.map(q => {
        const result = parseOptions(q.content, q.id);

        return {
            id: q.id,
            question: result.question,
            options: result.options
        };
    });
}

async function inputAnswers(questions) {
    const rl = readline.createInterface({
        input: stdin,
        output: stdout
    });

    try {
        for (const q of questions) {
            console.log(
                `\n${yellow(`Question ${q.id}:`)} ${q.question}`
            );

            q.options.forEach(option => {
                console.log(
                    `  ${option.label}. ${option.text}`
                );
            });

            while (true) {
                const input = (
    await rl.question("Enter correct answer: ")
).trim().toUpperCase();

const answer = /^[1-4]$/.test(input)
    ? Number(input) - 1
    : /^[A-D]$/.test(input)
        ? input.charCodeAt(0) - 65
        : -1;

if (answer === -1) {
    console.log(red("Invalid answer. Choose A-D or 1-4."));
    continue;
}

q.answer = answer;
break;
            }
        }
    } finally {
        rl.close();
    }
}

function buildExam(questions) {
    return {
        id: "special-mc",
        subject: "English",
        title: "Multiple Choice",
        outdated: false,

        blocks: [],

        questions: questions.map(q => ({
            id: q.id,
            type: "multiple_choice",
            question: q.question,
            options: q.options.map(option => option.text),
            answer: q.answer
        }))
    };
}

async function main() {
    const input = fs.readFileSync("input.txt", "utf8");
    const formatted =  formatInput(input);

    const questions = parseExam(formatted);

    if (!questions.length) {
        throw new Error("No questions found in input.txt.");
    }

    console.log(
        green(`Found ${questions.length} questions.`)
    );

    await inputAnswers(questions);

    const exam = buildExam(questions);

    fs.writeFileSync(
        "output.json",
        JSON.stringify(exam, null, 2),
        "utf8"
    );

    console.log(
        green(`\nSuccessfully converted ${questions.length} questions to output.json`)
    );
}

main().catch(error => {
    console.error(red("\nConversion failed: " + error.message));
    process.exitCode = 1;
});
