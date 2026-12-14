import type { StudyResult } from "./api";

export type SampleStudySet = { id: string; title: string; description: string; icon: string; tone: string; result: StudyResult };
export const SAMPLE_STUDY_SETS: SampleStudySet[] = [
  {
    id: "photosynthesis",
    title: "Biology: Photosynthesis",
    description: "How plants turn light into stored chemical energy",
    icon: "leaf-outline",
    tone: "#20A69A",
    result: {
      topic: "Biology: Photosynthesis",
      summary: "Photosynthesis is the process plants, algae and some bacteria use to convert light energy into chemical energy. In plants, it mainly takes place in chloroplasts. Chlorophyll absorbs light, water is split during the light-dependent reactions, and the Calvin cycle uses carbon dioxide to build sugars. Oxygen is released as a by-product. The overall equation is: 6CO₂ + 6H₂O + light energy → C₆H₁₂O₆ + 6O₂.",
      flashcards: [
        { question: "Where does photosynthesis mainly happen in plant cells?", answer: "In chloroplasts, which contain the light-absorbing pigment chlorophyll." },
        { question: "What are the raw materials for photosynthesis?", answer: "Carbon dioxide and water. Light provides the energy for the process." },
        { question: "What is the role of chlorophyll?", answer: "It absorbs light energy that powers the light-dependent reactions." },
        { question: "What gas is released during photosynthesis?", answer: "Oxygen, released when water molecules are split during the light-dependent reactions." }
      ],
      quiz: [
        { question: "Which organelle is the main site of photosynthesis in plants?", options: ["Mitochondrion", "Chloroplast", "Nucleus", "Ribosome"], answer: 1, explanation: "Chloroplasts contain chlorophyll and the structures needed for photosynthesis." },
        { question: "Which two substances are used to make sugar during photosynthesis?", options: ["Oxygen and glucose", "Nitrogen and oxygen", "Carbon dioxide and water", "Protein and water"], answer: 2, explanation: "Carbon dioxide supplies carbon, while water supplies electrons and hydrogen." },
        { question: "Why is oxygen released?", options: ["It is made when water is split", "It comes from the soil", "It is absorbed from the air", "It is produced by chlorophyll alone"], answer: 0, explanation: "The light-dependent reactions split water and release oxygen." }
      ],
      practiceTest: [
        { question: "Write the word equation for photosynthesis.", answer: "Carbon dioxide + water + light energy → glucose + oxygen." },
        { question: "Explain why photosynthesis is important to most food chains.", answer: "It stores energy in organic molecules such as glucose, which provide energy and matter for organisms that eat plants or other producers." }
      ]
    }
  },
  {
    id: "world-war-two",
    title: "World History: World War II",
    description: "Key turning points, dates and historical context",
    icon: "globe-outline",
    tone: "#4777B8",
    result: {
      topic: "World History: World War II",
      summary: "World War II lasted from 1939 to 1945 and involved countries across the world. In Europe, the war began when Nazi Germany invaded Poland on 1 September 1939. In 1941, Germany invaded the Soviet Union and Japan attacked Pearl Harbor, bringing the United States into the war. The Allied landings in Normandy on 6 June 1944 (D-Day) opened a major western front. Germany surrendered in May 1945; Japan surrendered in September 1945. The war reshaped international relations and helped lead to the creation of the United Nations.",
      flashcards: [
        { question: "When did World War II begin in Europe?", answer: "1 September 1939, when Nazi Germany invaded Poland." },
        { question: "What happened at Pearl Harbor in December 1941?", answer: "Japan attacked the US naval base at Pearl Harbor, after which the United States entered the war." },
        { question: "What was D-Day?", answer: "The Allied landings in Normandy, France, on 6 June 1944." },
        { question: "When did World War II end?", answer: "Germany surrendered in May 1945 and Japan surrendered in September 1945." }
      ],
      quiz: [
        { question: "Which event began World War II in Europe?", options: ["The invasion of Poland", "D-Day", "The attack on Pearl Harbor", "The fall of Berlin"], answer: 0, explanation: "Germany's invasion of Poland on 1 September 1939 led Britain and France to declare war." },
        { question: "Which country attacked Pearl Harbor?", options: ["Germany", "Italy", "Japan", "The Soviet Union"], answer: 2, explanation: "Japan attacked Pearl Harbor on 7 December 1941." },
        { question: "What was the main significance of D-Day?", options: ["It ended the war immediately", "It opened an Allied front in western Europe", "It began the war", "It created the United Nations"], answer: 1, explanation: "The Normandy landings opened a major western front against Nazi Germany." }
      ],
      practiceTest: [
        { question: "Give two events from 1941 that expanded the war.", answer: "Germany invaded the Soviet Union, and Japan attacked Pearl Harbor, bringing the United States into the war." },
        { question: "Why was D-Day an important turning point?", answer: "It allowed Allied forces to establish a large western front in occupied France and advance toward Germany." }
      ]
    }
  },
  {
    id: "newtons-laws",
    title: "Physics: Newton's Laws",
    description: "Motion, forces and the relationship between mass and acceleration",
    icon: "speedometer-outline",
    tone: "#6A83B9",
    result: {
      topic: "Physics: Newton's Laws",
      summary: "Newton's three laws describe how forces affect motion. The first law says an object stays at rest or moves at constant velocity unless acted on by a net external force (inertia). The second law states that the net force equals mass multiplied by acceleration: F = ma. The third law says forces come in equal and opposite pairs acting on different objects. These laws help explain everyday motion, from a book resting on a table to a bicycle speeding up.",
      flashcards: [
        { question: "What does Newton's first law describe?", answer: "Inertia: an object's motion stays unchanged unless a net external force acts on it." },
        { question: "What is Newton's second law equation?", answer: "F = ma: net force equals mass multiplied by acceleration." },
        { question: "What does Newton's third law say?", answer: "When object A exerts a force on object B, object B exerts an equal and opposite force on object A." },
        { question: "What is inertia?", answer: "The tendency of an object to resist changes to its state of motion." }
      ],
      quiz: [
        { question: "A 2 kg object accelerates at 3 m/s². What is the net force?", options: ["1.5 N", "5 N", "6 N", "9 N"], answer: 2, explanation: "F = ma = 2 × 3 = 6 newtons." },
        { question: "Which law explains why a passenger moves forward when a car stops suddenly?", options: ["First law", "Second law", "Third law", "Law of gravity only"], answer: 0, explanation: "Inertia means the passenger's body tends to keep moving until another force changes its motion." },
        { question: "Action and reaction forces act on…", options: ["The same object", "Two different objects", "Only moving objects", "Only objects at rest"], answer: 1, explanation: "The equal and opposite forces in Newton's third law act on different objects." }
      ],
      practiceTest: [
        { question: "Calculate the net force on a 4 kg object accelerating at 2 m/s².", answer: "F = ma = 4 × 2 = 8 N." },
        { question: "Explain Newton's third law using a swimmer pushing water backwards.", answer: "The swimmer pushes water backwards, and the water pushes the swimmer forwards with an equal and opposite force." }
      ]
    }
  }
];
