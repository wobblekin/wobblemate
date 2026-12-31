/** The order of the pictures in pictures/crowd.webp, ten in a row. */
const SHEET = 'angler bat bear bee beetle bunny butterfly capybara cat caterpillar chick coral cow crab crocodile deer dinosaur dog dolphin dragonfly duck elephant firefly fish flamingo fox frog giraffe goat hamster hedgehog hippo horse hummingbird husky jellyfish kangaroo koala ladybug lion llama monkey mouse narwhal octopus ostrich otter owl panda parrot peacock pelican penguin pig pigeon pufferfish raccoon red-panda robin rooster runner-dog seahorse seal shark sheep shell sleepy-cat sloth snail sparrow spider squid squirrel starfish swan tiger toucan turtle whale woodpecker'.split(' ');
export const cell = (id: string) => {
  const i = SHEET.indexOf(id);
  return `background-position:${((i % 10) / 9) * 100}% ${(Math.floor(i / 10) / 7) * 100}%`;
};
